import { createHash } from 'node:crypto';

import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

import type {
  AccountAddressBill,
  AccountFeePart,
  AccountMonthlySummary,
  AccountTxItem,
  BtcDirection,
  BtcFeeBearer,
  TokenFlow,
  TokenTx,
} from '@shared/api.interface';
import { encodeBase58 } from '@shared/base58';
import {
  checkTronAddress,
  normalizeTronHexAddress,
} from '@shared/tron-address';
import { TRON_CHAIN_CONFIG } from '@server/modules/chain/chain.config';
import { summarizeAccountMonths } from '@server/common/utils/account-summary';
import {
  buildTokenAsset,
  classifyTronTokenTx,
  emptyFlow,
  sortTokenAssets,
} from '@server/common/utils/token-flow';
import { maskAddress, errorSummary } from '@server/common/middleware/request-log.middleware';
import { UpstreamContextService } from '@server/modules/upstream/upstream-context.service';
import {
  UpstreamRequestService,
  UpstreamUnavailableError,
} from '@server/modules/upstream/upstream-request.service';
import { FiatRateService } from '@server/common/fiat/fiat-rate.service';

import type {
  TronAccountResponse,
  TronBlockResponse,
  TronTokenBalance,
  TronTokenBalanceResponse,
  TronTokenTransfer,
  TronTokenTransfersResponse,
  TronTransaction,
  TronTxDetail,
  TronTxListResponse,
} from './tron.types';
import { buildTronTokenFailure } from './tron-failure';

const CACHE_TTL_MS = 60_000;
/** 上游最终失败时，缓存仍可用于兜底的时长（写入后 30 分钟） */
const STALE_TTL_MS = 30 * 60 * 1000;
const CACHE_LIMIT = 50;
const TX_LIMIT = 50;
/** TRC-20 流水每页条数 */
const TOKEN_TX_LIMIT = 50;
/** 单张账单最多拉详情补根因的失败代币交易笔数，避免打爆索引服务 */
const MAX_FAILURE_DETAIL = 10;

interface TxDetailCacheEntry {
  detail: TronTxDetail | null;
  expiresAt: number;
}

interface CacheEntry {
  bill: AccountAddressBill;
  /** 缓存写入时间，用于算过期缓存的年龄 */
  storedAt: number;
  expiresAt: number;
}

interface TipCacheEntry {
  value: number;
  expiresAt: number;
}

/** 深拷贝账单，交给调用方标记过期状态时不改动缓存里的原对象 */
function cloneBill(bill: AccountAddressBill): AccountAddressBill {
  return {
    ...bill,
    confirmedTxs: bill.confirmedTxs.map((tx: AccountTxItem) => ({
      ...tx,
      feeParts: tx.feeParts
        ? tx.feeParts.map((part: AccountFeePart) => ({ ...part }))
        : null,
    })),
    monthlySummaries: bill.monthlySummaries.map(
      (month: AccountMonthlySummary) => ({ ...month }),
    ),
    scopeNotes: [...bill.scopeNotes],
  };
}

@Injectable()
export class TronService {
  private readonly logger = new Logger(TronService.name);
  private readonly cache = new Map<string, CacheEntry>();
  private readonly detailCache = new Map<string, TxDetailCacheEntry>();
  private tipCache: TipCacheEntry | null = null;

  constructor(
    private readonly upstream: UpstreamRequestService,
    private readonly upstreamContext: UpstreamContextService,
    private readonly fiatRate: FiatRateService,
  ) {}

  async getAddressBill(
    rawAddress: string,
    bypassCache = false,
  ): Promise<AccountAddressBill> {
    const startedAt = Date.now();
    const check = checkTronAddress(rawAddress);
    if (check.ok === false) {
      throw new BadRequestException(check.message);
    }
    const address = check.address;
    return this.upstreamContext.run(async () => {
      const cached = this.cache.get(address);
      if (!bypassCache && cached && cached.expiresAt > Date.now()) {
        this.upstreamContext.logQuery({
          chain: 'tron',
          address,
          durationMs: Date.now() - startedAt,
          cacheHit: true,
          stale: false,
        });
        return cached.bill;
      }

      try {
        const [balanceAtomic, rawTxs, tipHeight, tokenFlow] =
          await Promise.all([
            this.fetchBalance(address),
            this.fetchTransactions(address),
            this.fetchTipHeight(bypassCache),
            this.fetchTokenFlow(address),
          ]);
        const bill = this.buildBill(
          address,
          check.hex,
          balanceAtomic,
          rawTxs,
          tipHeight,
          tokenFlow,
        );
        this.writeCache(address, bill);
        this.upstreamContext.logQuery({
          chain: 'tron',
          address,
          durationMs: Date.now() - startedAt,
          cacheHit: false,
          stale: false,
        });
        return bill;
      } catch (error) {
        this.logger.error(
          `TRON 账单查询失败：${maskAddress(address)} ${errorSummary(error)}`,
        );

        const fallback = this.readStaleCache(address);
        if (fallback) {
          this.upstreamContext.logQuery({
            chain: 'tron',
            address,
            durationMs: Date.now() - startedAt,
            cacheHit: true,
            stale: true,
          });
          return fallback;
        }

        this.upstreamContext.logQuery({
          chain: 'tron',
          address,
          durationMs: Date.now() - startedAt,
          cacheHit: false,
          stale: false,
        });

        if (error instanceof BadRequestException) {
          throw error;
        }
        if (error instanceof UpstreamUnavailableError) {
          throw new ServiceUnavailableException(error.userMessage);
        }
        if (error instanceof ServiceUnavailableException) {
          throw error;
        }
        throw new ServiceUnavailableException(
          'TRON 数据服务暂时不可用，请稍后重试',
        );
      }
    });
  }

  /** 上游最终失败时用 30 分钟内的缓存兜底，返回深拷贝，不改动缓存原对象 */
  private readStaleCache(address: string): AccountAddressBill | null {
    const cached = this.cache.get(address);
    if (!cached) {
      return null;
    }
    const ageMs = Date.now() - cached.storedAt;
    if (ageMs > STALE_TTL_MS) {
      return null;
    }
    const bill = cloneBill(cached.bill);
    bill.stale = true;
    bill.cachedAgeSeconds = Math.round(ageMs / 1000);
    return bill;
  }

  private async fetchBalance(address: string): Promise<string> {
    const { data } = await this.upstream.request<TronAccountResponse>({
      sourceId: 'tron',
      method: 'GET',
      path: `/v1/accounts/${encodeURIComponent(address)}`,
      label: 'account',
    });
    this.assertResponse(data, 'TRON 余额');
    if (!Array.isArray(data.data)) {
      throw new ServiceUnavailableException('TRON 余额返回格式异常');
    }
    const balance = data.data[0]?.balance;
    return this.parseAtomic(balance, 'balance').toString();
  }

  private async fetchTransactions(
    address: string,
  ): Promise<TronTransaction[]> {
    const { data } = await this.upstream.request<TronTxListResponse>({
      sourceId: 'tron',
      method: 'GET',
      path: `/v1/accounts/${encodeURIComponent(address)}/transactions`,
      params: { limit: TX_LIMIT, only_confirmed: 'true' },
      label: 'transactions',
    });
    this.assertResponse(data, 'TRON 交易列表');
    if (!Array.isArray(data.data)) {
      throw new ServiceUnavailableException('TRON 交易列表返回格式异常');
    }
    return data.data;
  }

  /**
   * 拉 TRC-20 持仓与流水（tronscanapi，免 key）。
   * 任一上游失败只标 unavailable，主币账单照常返回；空结果与取不到必须分开。
   */
  private async fetchTokenFlow(address: string): Promise<TokenFlow> {
    let balances: TronTokenBalance[];
    let transfers: TronTokenTransfer[];
    try {
      const [balanceResp, transferResp] = await Promise.all([
        this.upstream.request<TronTokenBalanceResponse>({
          sourceId: 'tron-token',
          method: 'GET',
          path: '/api/account',
          params: { address },
          label: 'token-balance',
        }),
        this.upstream.request<TronTokenTransfersResponse>({
          sourceId: 'tron-token',
          method: 'GET',
          path: '/api/token_trc20/transfers',
          params: { limit: TOKEN_TX_LIMIT, start: 0, relatedAddress: address },
          label: 'token-transfers',
        }),
      ]);
      balances = balanceResp.data.trc20token_balances ?? [];
      transfers = transferResp.data.token_transfers ?? [];
    } catch (error: unknown) {
      this.logger.warn(
        `TRON 代币数据源不可用：${maskAddress(address)} ${errorSummary(error)}`,
      );
      return emptyFlow('unavailable', TRON_CHAIN_CONFIG.symbol);
    }

    const transactions = transfers.map((tx: TronTokenTransfer) =>
      classifyTronTokenTx(tx, address),
    );
    await this.attachTokenFailureDetails(transactions);

    // 汇率取不到时返回 null，持仓人民币估值随之一并留空，不影响代币流水
    const usdCnyRate = await this.fiatRate.getUsdCnyRate();

    const assets = balances
      .map((balance: TronTokenBalance) => {
        const decimals = Number.parseInt(
          String(balance.tokenDecimal ?? '0'),
          10,
        );
        const decimalsSafe =
          Number.isFinite(decimals) && decimals >= 0 ? decimals : 0;
        return buildTokenAsset(
          {
            contractAddress: balance.tokenId,
            name: balance.tokenName ?? balance.tokenAbbr ?? '未知代币',
            symbol: balance.tokenAbbr ?? '?',
            decimals: decimalsSafe,
            balanceAtomic: balance.balance ?? '0',
          },
          { usdCnyRate, keepAddressCase: true },
        );
      })
      .filter((asset) => asset.balanceAtomic !== '0');

    if (assets.length === 0 && transactions.length === 0) {
      return emptyFlow('empty', TRON_CHAIN_CONFIG.symbol);
    }
    return {
      state: 'ok',
      emptyText: '',
      assets: sortTokenAssets(assets),
      transactions,
    };
  }

  /** 对失败代币交易拉链上详情补根因；取不到详情时 failure 标 unavailable，不编原因 */
  private async attachTokenFailureDetails(
    transactions: TokenTx[],
  ): Promise<void> {
    const failed = transactions
      .filter((tx: TokenTx) => tx.kind === 'failed')
      .slice(0, MAX_FAILURE_DETAIL);
    await Promise.all(
      failed.map(async (tx: TokenTx) => {
        const detail = await this.fetchTxDetail(tx.hash);
        tx.failure = buildTronTokenFailure({ tx, detail });
      }),
    );
  }

  /** 按交易哈希取 transaction-info 详情；缓存 60s，失败返回 null 不抛错 */
  private async fetchTxDetail(hash: string): Promise<TronTxDetail | null> {
    const cached = this.detailCache.get(hash);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.detail;
    }
    let detail: TronTxDetail | null = null;
    try {
      const { data } = await this.upstream.request<TronTxDetail>({
        sourceId: 'tron-token',
        method: 'GET',
        path: '/api/transaction-info',
        params: { hash },
        label: 'tx-detail',
      });
      detail = data ?? null;
    } catch (error: unknown) {
      this.logger.warn(
        `TRON 交易详情取不到：${maskAddress(hash)} ${errorSummary(error)}`,
      );
      detail = null;
    }
    this.detailCache.set(hash, { detail, expiresAt: Date.now() + CACHE_TTL_MS });
    while (this.detailCache.size > CACHE_LIMIT) {
      const oldest = this.detailCache.keys().next().value;
      if (typeof oldest !== 'string') break;
      this.detailCache.delete(oldest);
    }
    return detail;
  }

  private async fetchTipHeight(bypassCache: boolean): Promise<number> {    if (
      !bypassCache &&
      this.tipCache &&
      this.tipCache.expiresAt > Date.now()
    ) {
      return this.tipCache.value;
    }
    const { data } = await this.upstream.request<TronBlockResponse>({
      sourceId: 'tron',
      method: 'POST',
      path: '/wallet/getnowblock',
      data: {},
      label: 'now-block',
    });
    const height = Number(data.block_header?.raw_data?.number);
    if (!Number.isSafeInteger(height) || height <= 0) {
      throw new ServiceUnavailableException('TRON 链顶返回格式异常');
    }
    this.tipCache = {
      value: height,
      expiresAt: Date.now() + CACHE_TTL_MS,
    };
    return height;
  }

  private assertResponse(
    data: {
      success?: boolean;
      error?: string;
      Error?: string;
    },
    label: string,
  ): void {
    if (data.success === false || data.error || data.Error) {
      throw new ServiceUnavailableException(
        `${label}返回异常：${
          data.error || data.Error || '未知错误'
        }`,
      );
    }
  }

  private toBase58(hex: string | null): string | null {
    if (!hex) {
      return null;
    }
    const bytes = Buffer.from(hex, 'hex');
    const checksum = createHash('sha256')
      .update(createHash('sha256').update(bytes).digest())
      .digest()
      .subarray(0, 4);
    return encodeBase58(
      Uint8Array.from([...bytes, ...checksum]),
    );
  }

  private parseAtomic(value: unknown, field: string): bigint {
    if (value === undefined || value === null) {
      return 0n;
    }
    if (typeof value === 'number') {
      if (!Number.isFinite(value) || value < 0) {
        throw new ServiceUnavailableException(
          `TRON 交易字段 ${field} 格式异常`,
        );
      }
      return BigInt(Math.trunc(value));
    }
    if (typeof value === 'string' && /^\d+$/.test(value)) {
      return BigInt(value);
    }
    throw new ServiceUnavailableException(
      `TRON 交易字段 ${field} 格式异常`,
    );
  }

  private decodeHexMessage(raw: string | undefined): string | null {
    if (!raw || raw.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(raw)) {
      return null;
    }
    const text = Buffer.from(raw, 'hex').toString('utf8');
    if (!text || text.includes('\uFFFD')) {
      return null;
    }
    const cleaned = text
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .trim();
    return cleaned || null;
  }

  private buildBill(
    address: string,
    addressHex: string,
    balanceAtomic: string,
    rawTxs: TronTransaction[],
    tipHeight: number,
    tokenFlow: TokenFlow,
  ): AccountAddressBill {
    const txs = rawTxs
      .map((tx: TronTransaction) =>
        this.normalizeTx(tx, addressHex, tipHeight),
      )
      .sort((a: AccountTxItem, b: AccountTxItem) => b.blockTime - a.blockTime);

    return {
      chain: 'tron',
      symbol: TRON_CHAIN_CONFIG.symbol,
      decimals: 6,
      address,
      balanceAtomic,
      txCount: txs.length,
      failedCount: txs.filter((tx: AccountTxItem) => tx.isError).length,
      contractTransferCount: txs.filter(
        (tx: AccountTxItem) => tx.isContractTransfer,
      ).length,
      confirmedTxs: txs,
      monthlySummaries: summarizeAccountMonths(txs),
      tokenFlow,
      tipHeight,
      tipLabel: '最新块高',
      feeLabel: '手续费',
      generatedAt: new Date().toISOString(),
      source: 'trongrid',
      truncated: rawTxs.length >= TX_LIMIT,
      dataSourceName: TRON_CHAIN_CONFIG.dataSourceName,
      dataSourceUrl: TRON_CHAIN_CONFIG.dataSourceUrl ?? '',
      scopeNotes: TRON_CHAIN_CONFIG.scopeNotes,
      explorerTxUrlTemplate: TRON_CHAIN_CONFIG.explorerTxUrlTemplate,
    };
  }

  private normalizeTx(
    tx: TronTransaction,
    addressHex: string,
    tipHeight: number,
  ): AccountTxItem {
    const hash = tx.txID;
    const blockTimeMs = tx.block_timestamp;
    const blockHeight = tx.blockNumber;
    if (
      typeof hash !== 'string' ||
      !hash ||
      typeof blockTimeMs !== 'number' ||
      !Number.isSafeInteger(blockTimeMs) ||
      blockTimeMs <= 0 ||
      typeof blockHeight !== 'number' ||
      !Number.isSafeInteger(blockHeight) ||
      blockHeight <= 0
    ) {
      throw new ServiceUnavailableException('TRON 交易时间或区块高度异常');
    }

    const contract = tx.raw_data?.contract?.[0];
    const contractValue = contract?.parameter?.value;
    const contractType = contract?.type ?? 'UNKNOWN';
    const fromHex = contractValue?.owner_address
      ? normalizeTronHexAddress(contractValue.owner_address)
      : null;
    const toHex = contractValue?.to_address
      ? normalizeTronHexAddress(contractValue.to_address)
      : null;
    const fromSelf = fromHex === addressHex;
    const toSelf = toHex === addressHex;

    let direction: BtcDirection | null = null;
    if (fromSelf && toSelf) {
      direction = 'self';
    } else if (fromSelf) {
      direction = 'out';
    } else if (toSelf) {
      direction = 'in';
    }

    const contractRet = tx.ret?.[0]?.contractRet;
    const isError = contractRet !== 'SUCCESS';
    const isContractTransfer = contractType !== 'TransferContract';
    const declaredValue = isContractTransfer
      ? 0n
      : this.parseAtomic(contractValue?.amount, 'amount');
    const feeTop = this.parseAtomic(tx.fee, 'fee');
    const feeRet = this.parseAtomic(tx.ret?.[0]?.fee, 'ret.fee');
    const fee = feeTop > 0n ? feeTop : feeRet;
    const energyFee = this.parseAtomic(tx.energy_fee, 'energy_fee');
    const netFee = this.parseAtomic(tx.net_fee, 'net_fee');

    let feeBearer: BtcFeeBearer = 'none';
    if (fromSelf) {
      feeBearer = 'self';
    } else if (toSelf) {
      feeBearer = 'counterparty';
    }

    const inflowAtomic =
      !isError && toSelf ? declaredValue : 0n;
    const outflowAtomic = fromSelf
      ? isError
        ? fee
        : declaredValue + fee
      : 0n;
    const netAtomic = inflowAtomic - outflowAtomic;

    const feeParts: AccountFeePart[] = [];
    if (energyFee > 0n) {
      feeParts.push({
        label: '能量费',
        atomic: energyFee.toString(),
      });
    }
    if (netFee > 0n) {
      feeParts.push({
        label: '带宽费',
        atomic: netFee.toString(),
      });
    }

    return {
      hash,
      direction,
      valueAtomic: declaredValue.toString(),
      inflowAtomic: inflowAtomic.toString(),
      outflowAtomic: outflowAtomic.toString(),
      netAtomic: netAtomic.toString(),
      feeAtomic: fee.toString(),
      feeBearer,
      feeParts: feeParts.length > 0 ? feeParts : null,
      isError,
      isContractTransfer,
      contractNote: isContractTransfer
        ? '合约/代币转账，本版未纳入金额'
        : null,
      statusText: contractRet ?? (isError ? 'FAILED' : 'SUCCESS'),
      failureReason: isError
        ? this.decodeHexMessage(tx.ret?.[0]?.resMessage) ??
          '接口不提供'
        : null,
      confirmations: Math.max(1, tipHeight - blockHeight + 1),
      from: this.toBase58(fromHex),
      to: this.toBase58(toHex),
      contractAddress: this.toBase58(
        contractValue?.contract_address
          ? normalizeTronHexAddress(
              contractValue.contract_address,
            )
          : null,
      ),
      blockTime: Math.floor(blockTimeMs / 1000),
      blockHeight,
      rawType: contractType,
    };
  }

  private writeCache(address: string, bill: AccountAddressBill): void {
    const now = Date.now();
    this.cache.delete(address);
    this.cache.set(address, {
      bill,
      storedAt: now,
      expiresAt: now + CACHE_TTL_MS,
    });
    while (this.cache.size > CACHE_LIMIT) {
      const oldest = this.cache.keys().next().value;
      if (typeof oldest !== 'string') {
        break;
      }
      this.cache.delete(oldest);
    }
  }
}
