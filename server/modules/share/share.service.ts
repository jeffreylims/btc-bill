import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { and, desc, eq, gt, lt, sql } from 'drizzle-orm';

import type {
  AdminBillShareSummary,
  BillShareMeta,
  BillShareStatus,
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
import { AdminAuditService } from '@server/modules/admin-audit/admin-audit.service';
import { BillViewService } from '@server/modules/bill-view/bill-view.service';
import { formatGeneratedAt } from '@server/modules/bill-view/view.shared';
import { ChainRegistryService } from '@server/modules/chain/chain.registry';

/** 24 字节 base64url = 32 位 URL 安全字符 */
const TOKEN_BYTES = 24;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32}$/u;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const ADMIN_LIST_LIMIT = 200;
const HOUR_MS = 60 * 60 * 1000;

/** 失效统一文案：不透露账单是否存在、属于哪条链或哪个地址 */
export const SHARE_INVALID_MESSAGE =
  '这个分享链接已过期或已被用完，可以请对方重新生成一份。';

const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

const expiresText = (expiresAt: Date): string =>
  `${formatGeneratedAt(expiresAt.toISOString())}（北京时间）`;

/** 分享标识与地址都脱敏：只留哈希前缀与地址首尾，不出现可复原的 token */
const shareCode = (tokenHash: string): string => tokenHash.slice(0, 8);

const shortAddress = (address: string): string =>
  address.length <= 14
    ? address
    : `${address.slice(0, 6)}…${address.slice(-4)}`;

const resolveShareStatus = (
  row: { revoked: boolean; viewCount: number; maxViews: number; expiresAt: Date },
  now: number,
): BillShareStatus => {
  if (row.revoked) {
    return 'revoked';
  }
  if (row.expiresAt.getTime() <= now) {
    return 'expired';
  }
  if (row.viewCount >= row.maxViews) {
    return 'exhausted';
  }
  return 'active';
};

@Injectable()
export class BillShareService {
  constructor(
    @Inject(APP_DB) private readonly db: AppDatabase,
    private readonly chainRegistry: ChainRegistryService,
    private readonly billViewService: BillViewService,
    private readonly auditService: AdminAuditService,
  ) {}

  /** 后台列表：只看脱敏概要，按创建时间倒序，最多 200 条 */
  async listForAdmin(): Promise<{
    items: AdminBillShareSummary[];
    total: number;
  }> {
    const rows = await this.db
      .select({
        id: billShareLink.id,
        tokenHash: billShareLink.tokenHash,
        chain: billShareLink.chain,
        address: billShareLink.address,
        expiresAt: billShareLink.expiresAt,
        maxViews: billShareLink.maxViews,
        viewCount: billShareLink.viewCount,
        revoked: billShareLink.revoked,
        createdAt: billShareLink.createdAt,
      })
      .from(billShareLink)
      .orderBy(desc(billShareLink.createdAt))
      .limit(ADMIN_LIST_LIMIT);
    const now = Date.now();
    return {
      items: rows.map((row) => this.toAdminSummary(row, now)),
      total: rows.length,
    };
  }

  /** 手动撤销：置 revoked 即让分享立刻失效，明文 token 不在任何地方留存 */
  async revokeForAdmin(
    id: string,
    actor: string,
    ipMasked: string,
  ): Promise<void> {
    if (!UUID_PATTERN.test(id)) {
      throw new NotFoundException('这个分享链接不存在，可能已经被清理');
    }
    const rows = await this.db
      .select({
        tokenHash: billShareLink.tokenHash,
        chain: billShareLink.chain,
        address: billShareLink.address,
        revoked: billShareLink.revoked,
      })
      .from(billShareLink)
      .where(eq(billShareLink.id, id))
      .limit(1);
    const target = rows[0];
    if (!target) {
      throw new NotFoundException('这个分享链接不存在，可能已经被清理');
    }
    if (target.revoked) {
      return;
    }
    await this.db
      .update(billShareLink)
      .set({ revoked: true, updatedAt: new Date() })
      .where(eq(billShareLink.id, id));
    await this.auditService.record({
      action: 'share_revoke',
      actor,
      ipMasked,
      summary: `撤销分享链接 ${shareCode(target.tokenHash)}（${this.chainLabel(target.chain)} ${shortAddress(target.address)}）`,
    });
  }

  private toAdminSummary(
    row: {
      id: string;
      tokenHash: string;
      chain: string;
      address: string;
      expiresAt: Date;
      maxViews: number;
      viewCount: number;
      revoked: boolean;
      createdAt: Date;
    },
    now: number,
  ): AdminBillShareSummary {
    const chain: ChainKey = isChainKey(row.chain) ? row.chain : 'btc';
    return {
      id: row.id,
      code: shareCode(row.tokenHash),
      chain,
      chainLabel: this.chainLabel(row.chain),
      addressShort: shortAddress(row.address),
      expiresAt: row.expiresAt.toISOString(),
      expiresAtText: expiresText(row.expiresAt),
      maxViews: row.maxViews,
      viewCount: row.viewCount,
      remainingViews: Math.max(0, row.maxViews - row.viewCount),
      status: resolveShareStatus(row, now),
      createdAt: row.createdAt.toISOString(),
    };
  }

  private chainLabel(chain: string): string {
    if (!isChainKey(chain)) {
      return chain.toUpperCase();
    }
    return this.chainRegistry.getAdapter(chain).config.name;
  }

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
