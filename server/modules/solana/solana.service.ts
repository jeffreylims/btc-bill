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
import { checkSolanaAddress } from '@shared/solana-address';
import { SOLANA_CHAIN_CONFIG } from '@server/modules/chain/chain.config';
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
  SolanaBalanceResult,
  SolanaParsedInstruction,
  SolanaRpcResponse,
  SolanaSignatureInfo,
  SolanaTransactionResult,
} from './solana.types';

const CACHE_TTL_MS = 60_000;
/** 缓存保留上限：上游最终失败时，30 分钟内的旧账单仍可兜底 */
const STALE_TTL_MS = 30 * 60 * 1000;
const CACHE_LIMIT = 50;
const TX_LIMIT = 50;
const SIGNATURE_LIMIT = TX_LIMIT + 1;
const TX_FETCH_CONCURRENCY = 5;

const SYSTEM_PROGRAM_ID = '11111111111111111111111111111111';
const COMPUTE_BUDGET_PROGRAM_ID =
  'ComputeBudget111111111111111111111111111111';
const MEMO_PROGRAM_ID = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';

interface CacheEntry {
  bill: AccountAddressBill;
  /** 缓存写入时间，用于计算过期缓存还能兜底多久 */
  storedAt: number;
  /** 新鲜期结束时间 */
  expiresAt: number;
}

interface TipCacheEntry {
  value: number;
  expiresAt: number;
}

interface NativeTransfer {
  source: string;
  destination: string;
  lamports: bigint;
}

@Injectable()
export class SolanaService {
  private readonly logger = new Logger(SolanaService.name);
  private readonly cache = new Map<string, CacheEntry>();
  private tipCache: TipCacheEntry | null = null;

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
        const check = checkSolanaAddress(rawAddress);
        if (check.ok === false) {
          throw new BadRequestException(check.message);
        }
        address = check.address;
        const cached = this.cache.get(address);
        if (!bypassCache && cached && cached.expiresAt > Date.now()) {
          cacheHit = true;
          return cached.bill;
        }

        try {
          const [balanceAtomic, signatures, tipSlot] = await Promise.all([
            this.fetchBalance(address),
            this.fetchSignatures(address),
            this.fetchTipSlot(bypassCache),
          ]);
          const selected = signatures.slice(0, TX_LIMIT);
          const rawTxs = await this.fetchTransactions(selected);
          const bill = this.buildBill(
            address,
            balanceAtomic,
            rawTxs,
            selected,
            tipSlot,
            signatures.length > TX_LIMIT,
          );
          this.writeCache(address, bill);
          return bill;
        } catch (error) {
          if (error instanceof UpstreamUnavailableError) {
            const fallback = this.readStaleBill(address);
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
            'Solana 数据服务暂时不可用，请稍后重试',
          );
        }
      } finally {
        this.upstreamContext.logQuery({
          chain: 'sol',
          address,
          durationMs: Date.now() - startedAt,
          cacheHit,
          stale,
        });
      }
    });
  }

  /** 上游最终失败时，30 分钟内写入的旧账单可兜底返回 */
  private readStaleBill(address: string): AccountAddressBill | null {
    const cached = this.cache.get(address);
    if (!cached) {
      return null;
    }
    const ageMs = Date.now() - cached.storedAt;
    if (ageMs > STALE_TTL_MS) {
      this.cache.delete(address);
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

  private logFailure(address: string, error: unknown): void {
    this.logger.error(
      `Solana 账单查询失败：${maskAddress(address)} ${errorSummary(error)}`,
    );
  }

  private async fetchBalance(address: string): Promise<string> {
    const data = await this.rpc<SolanaBalanceResult>(
      'getBalance',
      [address, { commitment: 'confirmed' }],
      'balance',
    );
    this.assertRpc(data, 'Solana 余额');
    const value = data.result?.value;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      throw new ServiceUnavailableException('Solana 余额返回格式异常');
    }
    return BigInt(Math.trunc(value)).toString();
  }

  private async fetchSignatures(
    address: string,
  ): Promise<SolanaSignatureInfo[]> {
    const data = await this.rpc<SolanaSignatureInfo[]>(
      'getSignaturesForAddress',
      [address, { limit: SIGNATURE_LIMIT, commitment: 'confirmed' }],
      'signatures',
    );
    this.assertRpc(data, 'Solana 交易列表');
    if (!Array.isArray(data.result)) {
      throw new ServiceUnavailableException(
        'Solana 交易列表返回格式异常',
      );
    }
    return data.result;
  }

  private async fetchTipSlot(bypassCache: boolean): Promise<number> {
    if (
      !bypassCache &&
      this.tipCache &&
      this.tipCache.expiresAt > Date.now()
    ) {
      return this.tipCache.value;
    }
    const data = await this.rpc<number>(
      'getSlot',
      [{ commitment: 'confirmed' }],
      'slot',
    );
    this.assertRpc(data, 'Solana 链顶');
    const slot = data.result;
    if (typeof slot !== 'number' || !Number.isSafeInteger(slot) || slot <= 0) {
      throw new ServiceUnavailableException('Solana 链顶返回格式异常');
    }
    this.tipCache = {
      value: slot,
      expiresAt: Date.now() + CACHE_TTL_MS,
    };
    return slot;
  }

  private async fetchTransactions(
    signatures: SolanaSignatureInfo[],
  ): Promise<SolanaTransactionResult[]> {
    const results: Array<SolanaTransactionResult | null> = new Array(
      signatures.length,
    ).fill(null);

    for (
      let offset = 0;
      offset < signatures.length;
      offset += TX_FETCH_CONCURRENCY
    ) {
      const batch = signatures.slice(
        offset,
        offset + TX_FETCH_CONCURRENCY,
      );
      await Promise.all(
        batch.map(
          async (signature: SolanaSignatureInfo, index: number) => {
            if (!signature.signature) {
              throw new ServiceUnavailableException(
                'Solana 交易签名缺失',
              );
            }
            results[offset + index] = await this.fetchTransaction(
              signature.signature,
            );
          },
        ),
      );
    }

    return results.map(
      (result: SolanaTransactionResult | null) => {
        if (!result) {
          throw new ServiceUnavailableException(
            'Solana 交易详情返回缺失',
          );
        }
        return result;
      },
    );
  }

  private async fetchTransaction(
    signature: string,
  ): Promise<SolanaTransactionResult> {
    const data = await this.rpc<SolanaTransactionResult | null>(
      'getTransaction',
      [
        signature,
        {
          encoding: 'jsonParsed',
          maxSupportedTransactionVersion: 1,
          commitment: 'confirmed',
        },
      ],
      'transaction',
    );
    this.assertRpc(data, 'Solana 交易详情');
    if (!data.result) {
      throw new ServiceUnavailableException('Solana 交易详情返回为空');
    }
    return data.result;
  }

  /**
   * 所有 JSON-RPC 请求统一走上游韧性层：
   * 单次超时、失败退避重试与熔断判定都由其负责。
   */
  private async rpc<T>(
    method: string,
    params: unknown[],
    label: string,
  ): Promise<SolanaRpcResponse<T>> {
    const response = await this.upstream.request<SolanaRpcResponse<T>>({
      sourceId: 'sol',
      method: 'POST',
      data: { jsonrpc: '2.0', id: 1, method, params },
      label,
    });
    return response.data;
  }

  private assertRpc<T>(
    data: SolanaRpcResponse<T>,
    label: string,
  ): void {
    if (data.error) {
      throw new ServiceUnavailableException(
        `${label}返回异常：${data.error.message || '未知错误'}`,
      );
    }
  }

  private parseAtomic(value: unknown, field: string): bigint {
    if (value === undefined || value === null) {
      return 0n;
    }
    if (typeof value === 'number') {
      if (!Number.isFinite(value) || value < 0) {
        throw new ServiceUnavailableException(
          `Solana 交易字段 ${field} 格式异常`,
        );
      }
      return BigInt(Math.trunc(value));
    }
    if (typeof value === 'string' && /^\d+$/.test(value)) {
      return BigInt(value);
    }
    throw new ServiceUnavailableException(
      `Solana 交易字段 ${field} 格式异常`,
    );
  }

  private isSystemInstruction(
    instruction: SolanaParsedInstruction,
  ): boolean {
    return (
      instruction.programId === SYSTEM_PROGRAM_ID ||
      instruction.program === 'system'
    );
  }

  private isContractInstruction(
    instruction: SolanaParsedInstruction,
  ): boolean {
    if (this.isSystemInstruction(instruction)) {
      return false;
    }
    const programId = instruction.programId ?? instruction.program;
    if (!programId) {
      return false;
    }
    return (
      programId !== COMPUTE_BUDGET_PROGRAM_ID &&
      programId !== MEMO_PROGRAM_ID
    );
  }

  private extractNativeTransfers(
    instructions: SolanaParsedInstruction[],
  ): NativeTransfer[] {
    const transfers: NativeTransfer[] = [];
    for (const instruction of instructions) {
      if (!this.isSystemInstruction(instruction)) {
        continue;
      }
      const parsed = instruction.parsed;
      if (!parsed || parsed.type !== 'transfer') {
        continue;
      }
      const info = parsed.info;
      const source = info?.source;
      const destination = info?.destination;
      const lamports = info?.lamports;
      if (
        typeof source !== 'string' ||
        typeof destination !== 'string' ||
        lamports === undefined
      ) {
        continue;
      }
      transfers.push({
        source,
        destination,
        lamports: this.parseAtomic(lamports, 'lamports'),
      });
    }
    return transfers;
  }

  private stringifyError(error: unknown): string {
    if (error === null || error === undefined) {
      return '接口不提供失败原因';
    }
    try {
      const text = JSON.stringify(error);
      return text ? text.slice(0, 400) : '接口不提供失败原因';
    } catch {
      return '接口不提供失败原因';
    }
  }

  private buildBill(
    address: string,
    balanceAtomic: string,
    rawTxs: SolanaTransactionResult[],
    signatures: SolanaSignatureInfo[],
    tipSlot: number,
    truncated: boolean,
  ): AccountAddressBill {
    const txs = rawTxs
      .map((result: SolanaTransactionResult, index: number) =>
        this.normalizeTx(
          result,
          signatures[index],
          address,
          tipSlot,
        ),
      )
      .sort((a: AccountTxItem, b: AccountTxItem) => b.blockTime - a.blockTime);

    return {
      chain: 'sol',
      symbol: SOLANA_CHAIN_CONFIG.symbol,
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
      tokenFlow: emptyFlow('unavailable', SOLANA_CHAIN_CONFIG.symbol),
      tipHeight: tipSlot,
      tipLabel: '最新槽位',
      feeLabel: '费用',
      generatedAt: new Date().toISOString(),
      source: 'solana-rpc',
      truncated,
      dataSourceName: SOLANA_CHAIN_CONFIG.dataSourceName,
      dataSourceUrl: SOLANA_CHAIN_CONFIG.dataSourceUrl ?? '',
      scopeNotes: SOLANA_CHAIN_CONFIG.scopeNotes,
      explorerTxUrlTemplate: SOLANA_CHAIN_CONFIG.explorerTxUrlTemplate,
    };
  }

  private normalizeTx(
    result: SolanaTransactionResult,
    signatureInfo: SolanaSignatureInfo,
    address: string,
    tipSlot: number,
  ): AccountTxItem {
    const meta = result.meta;
    if (!meta) {
      throw new ServiceUnavailableException('Solana 交易 meta 缺失');
    }
    const transaction = result.transaction;
    const hash =
      transaction?.signatures?.[0] ?? signatureInfo.signature;
    const slot = result.slot ?? signatureInfo.slot;
    const blockTime = result.blockTime ?? signatureInfo.blockTime;
    if (
      typeof hash !== 'string' ||
      !hash ||
      typeof slot !== 'number' ||
      !Number.isSafeInteger(slot) ||
      slot <= 0 ||
      typeof blockTime !== 'number' ||
      !Number.isSafeInteger(blockTime) ||
      blockTime <= 0
    ) {
      throw new ServiceUnavailableException(
        'Solana 交易时间或 slot 异常',
      );
    }

    const instructions =
      transaction?.message?.instructions ?? [];
    const accountKeys =
      transaction?.message?.accountKeys ?? [];
    const feePayer = accountKeys[0]?.pubkey ?? null;
    const fromSelf = feePayer === address;
    const fee = this.parseAtomic(meta.fee, 'fee');
    const isError = meta.err !== null && meta.err !== undefined;

    const allTransfers = this.extractNativeTransfers(instructions);
    const transfers = allTransfers.filter(
      (item: NativeTransfer) =>
        item.source === address || item.destination === address,
    );
    const hasSelf = transfers.some(
      (item: NativeTransfer) =>
        item.source === address && item.destination === address,
    );
    const selfValue = transfers
      .filter(
        (item: NativeTransfer) =>
          item.source === address && item.destination === address,
      )
      .reduce(
        (sum: bigint, item: NativeTransfer) => sum + item.lamports,
        0n,
      );
    const inflowValue = transfers
      .filter(
        (item: NativeTransfer) => item.destination === address,
      )
      .reduce(
        (sum: bigint, item: NativeTransfer) => sum + item.lamports,
        0n,
      );
    const outflowValue = transfers
      .filter((item: NativeTransfer) => item.source === address)
      .reduce(
        (sum: bigint, item: NativeTransfer) => sum + item.lamports,
        0n,
      );
    const toSelf = transfers.some(
      (item: NativeTransfer) => item.destination === address,
    );

    let direction: BtcDirection | null = null;
    if (hasSelf) {
      direction = 'self';
    } else if (outflowValue > 0n) {
      direction = 'out';
    } else if (inflowValue > 0n) {
      direction = 'in';
    } else if (fromSelf) {
      direction = 'out';
    }

    const declaredValue = hasSelf
      ? selfValue
      : outflowValue > 0n
        ? outflowValue
        : inflowValue;

    const contractInstruction = instructions.find(
      (instruction: SolanaParsedInstruction) =>
        this.isContractInstruction(instruction),
    );
    const isContractTransfer = contractInstruction !== undefined;
    const feeBearer: BtcFeeBearer = fromSelf
      ? 'self'
      : toSelf
        ? 'counterparty'
        : 'none';

    const inflowAtomic = isError ? 0n : inflowValue;
    const outflowAtomic = fromSelf
      ? isError
        ? fee
        : outflowValue + fee
      : 0n;
    const netAtomic = inflowAtomic - outflowAtomic;

    const logs = meta.logMessages ?? [];
    const lastLog =
      logs.length > 0 ? logs[logs.length - 1] : null;
    const failureReason = isError
      ? lastLog
        ? `${this.stringifyError(meta.err)}；${lastLog}`
        : this.stringifyError(meta.err)
      : null;

    return {
      hash,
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
      statusText: isError ? 'FAILED' : 'SUCCESS',
      failureReason,
      confirmations: Math.max(1, tipSlot - slot + 1),
      from:
        transfers[0]?.source ?? (fromSelf ? address : null),
      to: transfers[0]?.destination ?? null,
      contractAddress:
        contractInstruction?.programId ??
        contractInstruction?.program ??
        null,
      blockTime,
      blockHeight: slot,
      rawType:
        contractInstruction?.programId ??
        contractInstruction?.program ??
        'system',
    };
  }

  private writeCache(address: string, bill: AccountAddressBill): void {
    const storedAt = Date.now();
    this.cache.delete(address);
    this.cache.set(address, {
      bill,
      storedAt,
      expiresAt: storedAt + CACHE_TTL_MS,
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
