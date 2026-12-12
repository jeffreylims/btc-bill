import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

import type {
  AccountAddressBill,
  AccountTxItem,
  BtcDirection,
  BtcFeeBearer,
} from '@shared/api.interface';
import { checkTonAddress, tonRawToFriendly } from '@shared/ton-address';
import { GRAM_CHAIN_CONFIG } from '@server/modules/chain/chain.config';
import { summarizeAccountMonths } from '@server/common/utils/account-summary';
import { emptyFlow } from '@server/common/utils/token-flow';
import {
  maskAddress,
  UpstreamContextService,
} from '@server/modules/upstream/upstream-context.service';
import { errorSummary } from '@server/common/middleware/request-log.middleware';
import {
  UpstreamRequestService,
  UpstreamUnavailableError,
} from '@server/modules/upstream/upstream-request.service';

import type {
  GramAccountStatesResponse,
  GramMasterchainInfoResponse,
  GramMessage,
  GramTransaction,
  GramTransactionsResponse,
} from './gram.types';

const CACHE_TTL_MS = 60_000;
/** 缓存保留上限：上游最终失败时，30 分钟内的旧账单仍可兜底 */
const STALE_TTL_MS = 30 * 60 * 1000;
const TX_LIMIT = 50;
const TX_FETCH_LIMIT = TX_LIMIT + 1;

interface CacheEntry {
  bill: AccountAddressBill;
  storedAt: number;
  expiresAt: number;
}

@Injectable()
export class GramService {
  private readonly logger = new Logger(GramService.name);
  private readonly cache = new Map<string, CacheEntry>();

  constructor(
    private readonly upstream: UpstreamRequestService,
    private readonly upstreamContext: UpstreamContextService,
  ) {}

  async getAddressBill(
    rawAddress: string,
    bypassCache = false,
  ): Promise<AccountAddressBill> {
    return this.upstreamContext.run(async () => {
      const startedAt = Date.now();
      let address = rawAddress.trim();
      let cacheHit = false;
      let stale = false;

      try {
        const check = checkTonAddress(rawAddress);
        if (check.ok === false) {
          throw new BadRequestException(check.message);
        }
        address = check.address;
        const cached = this.cache.get(check.raw);
        if (!bypassCache && cached && cached.expiresAt > Date.now()) {
          cacheHit = true;
          return cached.bill;
        }

        try {
          const [balanceAtomic, transactions, chainTip] = await Promise.all([
            this.fetchBalance(check.raw),
            this.fetchTransactions(check.raw),
            this.fetchChainTip(),
          ]);
          const bill = this.buildBill(
            address,
            check.raw,
            balanceAtomic,
            transactions.slice(0, TX_LIMIT),
            transactions.length > TX_LIMIT,
            chainTip,
          );
          this.writeCache(check.raw, bill);
          return bill;
        } catch (error) {
          if (error instanceof UpstreamUnavailableError) {
            const fallback = this.readStaleBill(check.raw);
            if (fallback) {
              cacheHit = true;
              stale = true;
              return fallback;
            }
            this.logFailure(address, error);
            throw new ServiceUnavailableException(error.userMessage);
          }
          if (error instanceof ServiceUnavailableException) {
            throw error;
          }
          this.logFailure(address, error);
          throw new ServiceUnavailableException(
            'GRAM 数据服务暂时不可用，请稍后重试',
          );
        }
      } finally {
        this.upstreamContext.logQuery({
          chain: 'gram',
          address,
          durationMs: Date.now() - startedAt,
          cacheHit,
          stale,
        });
      }
    });
  }

  private readStaleBill(raw: string): AccountAddressBill | null {
    const cached = this.cache.get(raw);
    if (!cached) {
      return null;
    }
    const ageMs = Date.now() - cached.storedAt;
    if (ageMs > STALE_TTL_MS) {
      this.cache.delete(raw);
      return null;
    }
    const base = cached.bill;
    return {
      ...base,
      confirmedTxs: base.confirmedTxs.map((tx: AccountTxItem) => ({ ...tx })),
      monthlySummaries: base.monthlySummaries.map((item) => ({ ...item })),
      scopeNotes: [...base.scopeNotes],
      stale: true,
      cachedAgeSeconds: Math.round(ageMs / 1000),
    };
  }

  private writeCache(raw: string, bill: AccountAddressBill): void {
    const now = Date.now();
    this.cache.set(raw, {
      bill,
      storedAt: now,
      expiresAt: now + CACHE_TTL_MS,
    });
    if (this.cache.size > 50) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) {
        this.cache.delete(oldest);
      }
    }
  }

  private logFailure(address: string, error: unknown): void {
    this.logger.error(
      `GRAM 账单查询失败：${maskAddress(address)} ${errorSummary(error)}`,
    );
  }

  private async fetchBalance(raw: string): Promise<string> {
    const response = await this.upstream.request<GramAccountStatesResponse>({
      sourceId: 'gram',
      path: '/accountStates',
      params: { address: raw, include_boc: 'false' },
      label: 'address-state',
    });
    const accounts = response.data.accounts;
    if (!Array.isArray(accounts)) {
      throw new ServiceUnavailableException('GRAM 余额返回格式异常');
    }
    if (accounts.length === 0) {
      return '0';
    }
    return this.parseAtomic(accounts[0].balance, 'balance').toString();
  }

  private async fetchTransactions(raw: string): Promise<GramTransaction[]> {
    const response = await this.upstream.request<GramTransactionsResponse>({
      sourceId: 'gram',
      path: '/transactions',
      params: {
        account: raw,
        limit: TX_FETCH_LIMIT,
        include_boc: 'false',
      },
      label: 'address-transactions',
    });
    const transactions = response.data.transactions;
    if (!Array.isArray(transactions)) {
      throw new ServiceUnavailableException('GRAM 交易列表返回格式异常');
    }
    const nowSeconds = Math.floor(Date.now() / 1000);
    return transactions
      .filter((tx: GramTransaction) => {
        const time = tx.now;
        if (typeof time === 'number' && time > nowSeconds + 600) {
          return false;
        }
        return typeof tx.hash === 'string' && tx.hash !== '';
      })
      .sort(
        (a: GramTransaction, b: GramTransaction) =>
          (b.now ?? 0) - (a.now ?? 0),
      );
  }

  private parseAtomic(value: unknown, field: string): bigint {
    if (value === undefined || value === null) {
      return 0n;
    }
    if (typeof value === 'number') {
      if (!Number.isFinite(value) || value < 0) {
        throw new ServiceUnavailableException(
          `GRAM 交易字段 ${field} 格式异常`,
        );
      }
      return BigInt(Math.trunc(value));
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed === '') {
        return 0n;
      }
      if (/^\d+$/.test(trimmed)) {
        return BigInt(trimmed);
      }
    }
    throw new ServiceUnavailableException(
      `GRAM 交易字段 ${field} 格式异常`,
    );
  }

  /** 普通主币转账的 opcode 为空或 0x0；其余（jetton、合约调用）视为合约消息 */
  private isPlainMessage(message: GramMessage): boolean {
    const opcode = message.opcode;
    if (typeof opcode !== 'string' || opcode === '') {
      return true;
    }
    return /^0x0+$/i.test(opcode);
  }

  private sameAddress(left: string | null | undefined, raw: string): boolean {
    return typeof left === 'string' && left.toLowerCase() === raw.toLowerCase();
  }

  private toDisplayAddress(
    value: string | null | undefined,
    raw: string,
  ): string | null {
    if (typeof value !== 'string' || value === '') {
      return null;
    }
    if (this.sameAddress(value, raw)) {
      return tonRawToFriendly(raw);
    }
    return tonRawToFriendly(value);
  }

  private toUrlSafeHash(hash: string): string {
    return hash.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  /** 主链最新块高用于算确认数；拿不到时返回 null，改用本批最高块高兜底 */
  private async fetchChainTip(): Promise<number | null> {
    try {
      const response = await this.upstream.request<GramMasterchainInfoResponse>({
        sourceId: 'gram',
        path: '/masterchainInfo',
        label: 'masterchain-info',
      });
      const seqno = response.data.last?.seqno;
      return typeof seqno === 'number' && seqno > 0 ? seqno : null;
    } catch (error) {
      this.logger.warn(
        `GRAM 主链块高获取失败，改用本批最高块高：${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
  }

  private buildBill(
    address: string,
    raw: string,
    balanceAtomic: string,
    rawTxs: GramTransaction[],
    truncated: boolean,
    chainTip: number | null,
  ): AccountAddressBill {
    let batchTip = 0;
    for (const tx of rawTxs) {
      const seqno = tx.mc_block_seqno;
      if (typeof seqno === 'number' && seqno > batchTip) {
        batchTip = seqno;
      }
    }
    const tipSeqno = chainTip ?? batchTip;
    const txs = rawTxs.map((tx: GramTransaction) =>
      this.normalizeTx(tx, raw, address, tipSeqno),
    );

    return {
      chain: 'gram',
      symbol: GRAM_CHAIN_CONFIG.symbol,
      decimals: 9,
      address,
      balanceAtomic,
      txCount: txs.length,
      failedCount: txs.filter((tx: AccountTxItem) => tx.isError).length,
      contractTransferCount: txs.filter(
        (tx: AccountTxItem) => tx.isContractTransfer,
      ).length,
      confirmedTxs: txs,
      monthlySummaries: summarizeAccountMonths(txs),
      tokenFlow: emptyFlow('unavailable', GRAM_CHAIN_CONFIG.symbol),
      tipHeight: tipSeqno,
      tipLabel: '最新主区块',
      feeLabel: '费用',
      generatedAt: new Date().toISOString(),
      source: 'toncenter-v3',
      truncated,
      dataSourceName: GRAM_CHAIN_CONFIG.dataSourceName,
      dataSourceUrl: GRAM_CHAIN_CONFIG.dataSourceUrl ?? '',
      scopeNotes: GRAM_CHAIN_CONFIG.scopeNotes,
      explorerTxUrlTemplate: GRAM_CHAIN_CONFIG.explorerTxUrlTemplate,
    };
  }

  private normalizeTx(
    tx: GramTransaction,
    raw: string,
    address: string,
    tipSeqno: number,
  ): AccountTxItem {
    const hash = tx.hash;
    const time = tx.now;
    if (typeof hash !== 'string' || !hash) {
      throw new ServiceUnavailableException('GRAM 交易哈希缺失');
    }
    if (typeof time !== 'number' || !Number.isSafeInteger(time) || time <= 0) {
      throw new ServiceUnavailableException('GRAM 交易时间异常');
    }

    const inMsg = tx.in_msg ?? null;
    const outMsgs = Array.isArray(tx.out_msgs) ? tx.out_msgs : [];
    const fee = this.parseAtomic(tx.total_fees, 'total_fees');
    const compute = tx.description?.compute_ph;
    const exitCode =
      compute && typeof compute.exit_code === 'number'
        ? compute.exit_code
        : null;
    const isError =
      tx.description?.aborted === true ||
      (compute !== undefined && compute.success === false);

    let inflow = 0n;
    let outflow = 0n;
    let selfValue = 0n;
    let hasContractMessage = false;
    let rawType: string | null = null;

    if (inMsg) {
      if (!this.isPlainMessage(inMsg)) {
        hasContractMessage = true;
        rawType = inMsg.decoded_opcode ?? inMsg.opcode ?? null;
      } else {
        const value = this.parseAtomic(inMsg.value, 'in_msg.value');
        if (value > 0n && typeof inMsg.source === 'string' && inMsg.source) {
          if (this.sameAddress(inMsg.source, raw)) {
            selfValue += value;
          } else {
            inflow += value;
          }
        }
      }
    }

    for (const message of outMsgs) {
      if (!this.isPlainMessage(message)) {
        hasContractMessage = true;
        rawType = rawType ?? message.decoded_opcode ?? message.opcode ?? null;
        continue;
      }
      const value = this.parseAtomic(message.value, 'out_msgs.value');
      if (value <= 0n) {
        continue;
      }
      if (this.sameAddress(message.destination, raw)) {
        selfValue += value;
      } else if (typeof message.destination === 'string' && message.destination) {
        outflow += value;
      }
    }

    const plainMoved = inflow + outflow + selfValue;
    const isContractTransfer = hasContractMessage && plainMoved === 0n;

    let direction: BtcDirection | null = null;
    if (!isContractTransfer) {
      if (selfValue > 0n) {
        direction = 'self';
      } else if (outflow > 0n) {
        direction = 'out';
      } else if (inflow > 0n) {
        direction = 'in';
      }
    }

    const declaredValue = isContractTransfer
      ? 0n
      : selfValue > 0n
        ? selfValue
        : outflow > 0n
          ? outflow
          : inflow;

    const inflowAtomic = isError ? 0n : inflow;
    const outflowAtomic = isContractTransfer
      ? fee
      : isError
        ? fee
        : outflow + fee;
    const netAtomic = inflowAtomic - outflowAtomic;
    const feeBearer: BtcFeeBearer = 'self';

    const outDestination = outMsgs.find(
      (message: GramMessage) => typeof message.destination === 'string',
    );
    const from = this.toDisplayAddress(inMsg?.source ?? null, raw);
    const to = this.toDisplayAddress(
      direction === 'in'
        ? inMsg?.destination ?? raw
        : outDestination?.destination ?? inMsg?.destination ?? null,
      raw,
    );

    const statusText = isError
      ? tx.description?.aborted === true
        ? 'ABORTED'
        : 'FAILED'
      : 'SUCCESS';
    const failureReason = isError
      ? exitCode !== null && exitCode !== 0
        ? `执行失败，退出码 ${exitCode}`
        : '交易被中止，金额没有生效'
      : null;

    return {
      hash: this.toUrlSafeHash(hash),
      direction,
      valueAtomic: declaredValue.toString(),
      inflowAtomic: inflowAtomic.toString(),
      outflowAtomic: outflowAtomic.toString(),
      netAtomic: netAtomic.toString(),
      feeAtomic: fee.toString(),
      feeBearer,
      feeParts: null,
      isError,
      isContractTransfer,
      contractNote: isContractTransfer
        ? '合约/代币转账，本版未纳入金额'
        : null,
      statusText,
      failureReason,
      confirmations: Math.max(
        1,
        tipSeqno - (tx.mc_block_seqno ?? tipSeqno) + 1,
      ),
      from,
      to,
      contractAddress: isContractTransfer
        ? this.toDisplayAddress(
            outMsgs[0]?.destination ?? inMsg?.source ?? null,
            raw,
          )
        : null,
      blockTime: time,
      blockHeight: tx.mc_block_seqno ?? 0,
      rawType,
    };
  }
}
