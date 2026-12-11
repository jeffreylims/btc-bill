import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { and, eq, gt, lt, sql } from 'drizzle-orm';

import type {
  BillShareMeta,
  BillShareView,
  ChainKey,
  CreateBillShareRequest,
  CreateBillShareResult,
} from '@shared/api.interface';
import { isChainKey } from '@shared/api.interface';
import { checkBtcAddress } from '@shared/btc-address';
import { checkEthAddress } from '@shared/eth-address';
import { checkSolanaAddress } from '@shared/solana-address';
import { checkTonAddress } from '@shared/ton-address';
import { checkTronAddress } from '@shared/tron-address';
import { APP_DB } from '@server/database/db.module';
import type { AppDatabase } from '@server/database/db.module';
import { billShareLink } from '@server/database/tables';
import { BillViewService } from '@server/modules/bill-view/bill-view.service';
import { formatGeneratedAt } from '@server/modules/bill-view/view.shared';
import { ChainRegistryService } from '@server/modules/chain/chain.registry';

/** 24 字节 base64url = 32 位 URL 安全字符 */
const TOKEN_BYTES = 24;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32}$/u;
const HOUR_MS = 60 * 60 * 1000;

/** 失效统一文案：不透露账单是否存在、属于哪条链或哪个地址 */
export const SHARE_INVALID_MESSAGE =
  '这个分享链接已过期或已被用完，可以请对方重新生成一份。';

const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

const expiresText = (expiresAt: Date): string =>
  `${formatGeneratedAt(expiresAt.toISOString())}（北京时间）`;

@Injectable()
export class BillShareService {
  constructor(
    @Inject(APP_DB) private readonly db: AppDatabase,
    private readonly chainRegistry: ChainRegistryService,
    private readonly billViewService: BillViewService,
  ) {}

  async create(
    input: CreateBillShareRequest,
  ): Promise<CreateBillShareResult> {
    const chain = this.requireChain(input.chain);
    const { config } = await this.chainRegistry.resolve(chain);
    if (config.available === false) {
      throw new ServiceUnavailableException(
        config.unavailableMessage || '这条链暂时没有开放',
      );
    }
    const address = this.normalizeAddress(chain, input.address);
    const expiresAt = new Date(
      Date.now() + input.expiresInHours * HOUR_MS,
    );
    const maxViews = input.maxViews ?? 100;
    const token = randomBytes(TOKEN_BYTES).toString('base64url');

    await this.db.insert(billShareLink).values({
      tokenHash: hashToken(token),
      chain,
      address,
      expiresAt,
      maxViews,
      viewCount: 0,
      revoked: false,
    });

    return {
      token,
      sharePath: `/share/${token}`,
      expiresAt: expiresAt.toISOString(),
      expiresAtText: expiresText(expiresAt),
      maxViews,
    };
  }

  /** 原子校验 + 计数：过期、撤销、达到上限任一命中都不返回账单内容 */
  async resolveShare(
    token: string,
    ipMasked: string,
  ): Promise<BillShareView> {
    if (!TOKEN_PATTERN.test(token)) {
      throw new NotFoundException(SHARE_INVALID_MESSAGE);
    }
    const now = new Date();
    const rows = await this.db
      .update(billShareLink)
      .set({
        viewCount: sql`${billShareLink.viewCount} + 1`,
        updatedAt: now,
      })
      .where(
        and(
          eq(billShareLink.tokenHash, hashToken(token)),
          eq(billShareLink.revoked, false),
          gt(billShareLink.expiresAt, now),
          lt(billShareLink.viewCount, billShareLink.maxViews),
        ),
      )
      .returning({
        chain: billShareLink.chain,
        address: billShareLink.address,
        expiresAt: billShareLink.expiresAt,
        maxViews: billShareLink.maxViews,
        viewCount: billShareLink.viewCount,
      });
    const record = rows[0];
    if (!record) {
      throw new NotFoundException(SHARE_INVALID_MESSAGE);
    }

    const view = await this.billViewService.getView(
      record.chain,
      record.address,
      false,
      ipMasked,
    );
    const share: BillShareMeta = {
      expiresAt: record.expiresAt.toISOString(),
      expiresAtText: expiresText(record.expiresAt),
      maxViews: record.maxViews,
      viewCount: record.viewCount,
      remainingViews: Math.max(0, record.maxViews - record.viewCount),
    };
    return { view, share };
  }

  private requireChain(rawChain: string): ChainKey {
    const chain = rawChain.trim().toLowerCase();
    if (!isChainKey(chain)) {
      throw new BadRequestException(`不支持的链：${rawChain}`);
    }
    return chain;
  }

  private normalizeAddress(chain: ChainKey, rawAddress: string): string {
    const address = rawAddress.trim();
    if (!address) {
      throw new BadRequestException('请先填入要分享的地址');
    }
    switch (chain) {
      case 'btc': {
        const result = checkBtcAddress(address);
        if (result.ok === false) {
          throw new BadRequestException(result.message);
        }
        return result.parsed.normalized;
      }
      case 'eth':
      case 'bsc': {
        const result = checkEthAddress(
          address,
          chain === 'bsc' ? 'BSC' : 'ETH',
        );
        if (result.ok === false) {
          throw new BadRequestException(result.message);
        }
        return result.address;
      }
      case 'tron': {
        const result = checkTronAddress(address);
        if (result.ok === false) {
          throw new BadRequestException(result.message);
        }
        return result.address;
      }
      case 'sol': {
        const result = checkSolanaAddress(address);
        if (result.ok === false) {
          throw new BadRequestException(result.message);
        }
        return result.address;
      }
      case 'gram': {
        const result = checkTonAddress(address);
        if (result.ok === false) {
          throw new BadRequestException(result.message);
        }
        return result.address;
      }
      default:
        throw new BadRequestException(`不支持的链：${chain}`);
    }
  }
}
