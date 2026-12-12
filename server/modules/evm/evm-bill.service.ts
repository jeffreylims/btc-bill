import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

import type {
  BtcDirection,
  EthAddressBill,
  EthMonthlySummary,
  EthTxItem,
  ReplayFailureInfo,
  TokenFlow,
  TokenTx,
} from '@shared/api.interface';
import { checkEthAddress } from '@shared/eth-address';
import { UpstreamContextService } from '@server/modules/upstream/upstream-context.service';
import {
  UpstreamRequestService,
  UpstreamUnavailableError,
} from '@server/modules/upstream/upstream-request.service';
import type {
  RoutescanProxyResponse,
  RoutescanResponse,
  RoutescanTokenTx,
  RoutescanTx,
} from '@server/modules/eth/routescan.types';
import {
  buildTokenAsset,
  classifyEvmTokenTx,
  emptyFlow,
  sortTokenAssets,
} from '@server/common/utils/token-flow';
import { FiatRateService } from '@server/common/fiat/fiat-rate.service';

import { EvmReplayClient } from './evm-replay.client';
import type { ReplayResult } from './evm-replay.client';
import { decodeEvmTokenCall } from './token-call-decode';
import { buildEvmTokenFailure } from './evm-token-failure';
import type { EvmChainProfile } from './evm.types';

const CACHE_TTL_MS = 60_000;
const STALE_TTL_MS = 30 * 60 * 1000;
const CACHE_LIMIT = 50;
const TX_LIMIT = 50;
const TX_PROBE_LIMIT = 51;
/** 单张账单最多重放的失败交易笔数，避免打爆 RPC */
const MAX_REPLAY = 10;

interface CacheEntry {
  bill: EthAddressBill;
  storedAt: number;
  expiresAt: number;
}

interface MonthBucket {
  txCount: number;
  failedCount: number;
  incomeWei: bigint;
  specialInflowWei: bigint;
  specialInflowCount: number;
  expenseWei: bigint;
  selfCount: number;
  selfWei: bigint;
  gasFeeWei: bigint;
  netWei: bigint;
}

const MONTH_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
});

function formatShanghaiMonth(unixSeconds: number): string {
  const parts = MONTH_FORMATTER.formatToParts(new Date(unixSeconds * 1000));
  const year = parts.find((part) => part.type === 'year')?.value ?? '';
  const month = parts.find((part) => part.type === 'month')?.value ?? '';
  return `${year}-${month}`;
}

@Injectable()
export class EvmBillService {
  private readonly logger = new Logger(EvmBillService.name);
  private readonly cache = new Map<string, CacheEntry>();
  private readonly missingKeyWarned = new Set<string>();
  private readonly replayClient = new EvmReplayClient();

  constructor(
    private readonly upstream: UpstreamRequestService,
    private readonly upstreamContext: UpstreamContextService,
    private readonly fiatRate: FiatRateService,
  ) {}

  async getAddressBill(
    profile: EvmChainProfile,
    rawAddress: string,
    bypassCache = false,
  ): Promise<EthAddressBill> {
    const check = checkEthAddress(
      rawAddress,
      profile.chain === 'bsc' ? 'BSC' : 'ETH',
    );
    if (check.ok === false) {
      throw new BadRequestException(check.message);
    }
    const address = check.address;
    const cacheKey = `${profile.chain}:${address}`;
    const fallbackMessage = `${profile.displayName}数据服务暂时不可用，请稍后重试`;

    return this.upstreamContext.run(async () => {
      const startedAt = Date.now();
      let cacheHit = false;
      let stale = false;
      try {
        const cached = this.cache.get(cacheKey);
        if (!bypassCache && cached && cached.expiresAt > Date.now()) {
          cacheHit = true;
          return cached.bill;
        }
        if (this.isApiKeyMissing(profile)) {
          throw new ServiceUnavailableException(fallbackMessage);
        }
        const [balanceWei, rawTxs, tipHeight] = await Promise.all([
          this.fetchBalance(profile, address),
          this.fetchTransactions(profile, address),
          this.fetchTipHeight(profile),
        ]);
        // 代币数据与主币隔离：代币拉取失败只标 unavailable，不拖垮主币账单
        const tokenFlow = await this.fetchTokenFlow(profile, address);
        const bill = await this.buildBill(
          profile,
          address,
          balanceWei,
          rawTxs,
          tipHeight,
          tokenFlow,
        );
        this.writeCache(cacheKey, bill);
        return bill;
      } catch (error) {
        const staleBill = this.readStaleBill(cacheKey);
        if (staleBill !== null) {
          stale = true;
          return staleBill;
        }
        this.logger.error(
          `${profile.displayName}账单查询失败`,
          error instanceof Error ? error.stack : String(error),
        );
        if (error instanceof UpstreamUnavailableError) {
          throw new ServiceUnavailableException(error.userMessage);
        }
        if (
          error instanceof BadRequestException ||
          error instanceof ServiceUnavailableException
        ) {
          throw error;
        }
        throw new ServiceUnavailableException(fallbackMessage);
      } finally {
        this.upstreamContext.logQuery({
          chain: profile.chain,
          address,
          durationMs: Date.now() - startedAt,
          cacheHit,
          stale,
        });
      }
    });
  }

  /** 上游最终失败时，30 分钟内的旧账单可兜底返回；不改动缓存里的原对象 */
  private readStaleBill(cacheKey: string): EthAddressBill | null {
    const cached = this.cache.get(cacheKey);
    if (!cached) {
      return null;
    }
    const ageMs = Date.now() - cached.storedAt;
    if (ageMs > STALE_TTL_MS) {
      return null;
    }
    return {
      ...cached.bill,
      stale: true,
      cachedAgeSeconds: Math.round(ageMs / 1000),
      confirmedTxs: cached.bill.confirmedTxs.map((tx: EthTxItem) => ({
        ...tx,
      })),
      monthlySummaries: cached.bill.monthlySummaries.map(
        (summary: EthMonthlySummary) => ({ ...summary }),
      ),
    };
  }

  private isApiKeyMissing(profile: EvmChainProfile): boolean {
    if (!profile.requireApiKey || !profile.apiKeyEnv) {
      return false;
    }
    if (this.readApiKey(profile) !== null) {
      return false;
    }
    if (!this.missingKeyWarned.has(profile.chain)) {
      this.missingKeyWarned.add(profile.chain);
      this.logger.warn(
        JSON.stringify({
          event: 'upstream.missing_key',
          sourceId: profile.sourceId,
          chain: profile.chain,
          env: profile.apiKeyEnv,
        }),
      );
    }
    return true;
  }

  private readApiKey(profile: EvmChainProfile): string | null {
    if (!profile.apiKeyEnv) {
      return null;
    }
    const value = process.env[profile.apiKeyEnv]?.trim() ?? '';
    return value.length > 0 ? value : null;
  }

  private buildParams(
    profile: EvmChainProfile,
    params: Record<string, string | number>,
  ): Record<string, string | number> {
    const merged: Record<string, string | number> = {
      ...profile.fixedParams,
      ...params,
    };
    const apiKey = this.readApiKey(profile);
    if (apiKey !== null && profile.apiKeyParam) {
      merged[profile.apiKeyParam] = apiKey;
    }
    return merged;
  }

  private failMessage(profile: EvmChainProfile, detail: string): string {
    if (profile.exposeUpstreamDetail === false) {
      return `${profile.displayName}数据服务暂时不可用，请稍后重试`;
    }
    return detail;
  }

  private async fetchBalance(
    profile: EvmChainProfile,
    address: string,
  ): Promise<string> {
    const { data } = await this.upstream.request<RoutescanResponse<string>>({
      sourceId: profile.sourceId,
      params: this.buildParams(profile, {
        module: 'account',
        action: 'balance',
        address,
        tag: 'latest',
      }),
      label: 'balance',
    });
    this.assertAccountStatus(profile, data, `${profile.displayName}余额`);
    if (typeof data.result !== 'string') {
      throw new ServiceUnavailableException(
        `${profile.displayName}余额返回格式异常`,
      );
    }
    try {
      return BigInt(data.result).toString();
    } catch {
      throw new ServiceUnavailableException(
        `${profile.displayName}余额返回格式异常`,
      );
    }
  }

  private async fetchTransactions(
    profile: EvmChainProfile,
    address: string,
  ): Promise<RoutescanTx[]> {
    const { data } = await this.upstream.request<
      RoutescanResponse<RoutescanTx[] | string>
    >({
      sourceId: profile.sourceId,
      params: this.buildParams(profile, {
        module: 'account',
        action: 'txlist',
        address,
        page: 1,
        offset: TX_PROBE_LIMIT,
        sort: 'desc',
      }),
      label: 'txlist',
    });
    if (data.status === '0') {
      if (data.message?.toLowerCase().includes('no transactions')) {
        return [];
      }
      throw new ServiceUnavailableException(
        this.failMessage(
          profile,
          `${profile.displayName}交易列表返回异常：${this.errorMessage(data)}`,
        ),
      );
    }
    this.assertAccountStatus(
      profile,
      data,
      `${profile.displayName}交易列表`,
    );
    if (!Array.isArray(data.result)) {
      throw new ServiceUnavailableException(
        `${profile.displayName}交易列表返回格式异常`,
      );
    }
    return data.result;
  }

  private async fetchTokenTxs(
    profile: EvmChainProfile,
    address: string,
  ): Promise<RoutescanTokenTx[]> {
    const { data } = await this.upstream.request<
      RoutescanResponse<RoutescanTokenTx[] | string>
    >({
      sourceId: profile.sourceId,
      params: this.buildParams(profile, {
        module: 'account',
        action: 'tokentx',
        address,
        page: 1,
        offset: TX_LIMIT,
        sort: 'desc',
      }),
      label: 'tokentx',
    });
    if (data.status === '0') {
      if (data.message?.toLowerCase().includes('no transactions')) {
        return [];
      }
      throw new ServiceUnavailableException(
        this.failMessage(
          profile,
          `${profile.displayName}代币流水返回异常：${this.errorMessage(data)}`,
        ),
      );
    }
    this.assertAccountStatus(profile, data, `${profile.displayName}代币流水`);
    if (!Array.isArray(data.result)) {
      throw new ServiceUnavailableException(
        `${profile.displayName}代币流水返回格式异常`,
      );
    }
    return data.result;
  }

  private async fetchTokenBalance(
    profile: EvmChainProfile,
    address: string,
    contract: string,
  ): Promise<string> {
    const { data } = await this.upstream.request<RoutescanResponse<string>>({
      sourceId: profile.sourceId,
      params: this.buildParams(profile, {
        module: 'account',
        action: 'tokenbalance',
        contractaddress: contract,
        address,
        tag: 'latest',
      }),
      label: 'tokenbalance',
    });
    this.assertAccountStatus(profile, data, `${profile.displayName}代币余额`);
    if (typeof data.result !== 'string') {
      return '0';
    }
    try {
      return BigInt(data.result).toString();
    } catch {
      return '0';
    }
  }

  /**
   * 对失败代币交易补根因：按哈希取交易详情解码 calldata，链上重放取 revert，
   * 并对比当前可见余额；取不到的环节标 unavailable，不编原因。
   */
  private async attachTokenFailureDetails(
    profile: EvmChainProfile,
    address: string,
    transactions: TokenTx[],
  ): Promise<void> {
    const failed = transactions
      .filter((tx: TokenTx) => tx.kind === 'failed')
      .slice(0, MAX_REPLAY);
    await Promise.all(
      failed.map(async (tx: TokenTx) => {
        const detail = await this.replayClient.fetchTransaction(
          profile.chain,
          tx.hash,
        );
        const call = decodeEvmTokenCall(detail?.input ?? null);

        let replay: ReplayResult | null = null;
        if (detail) {
          replay = await this.replayClient.replay(profile.chain, {
            hash: detail.hash,
            from: detail.from,
            to: detail.to,
            input: detail.input,
            valueWei: '0',
            gasLimit: detail.gas,
            blockHeight: detail.blockNumber,
            gasExhausted: detail.gasExhausted,
          });
        }

        let balanceAtomic: string | null = null;
        try {
          balanceAtomic = await this.fetchTokenBalance(
            profile,
            address,
            tx.contractAddress,
          );
        } catch {
          balanceAtomic = null;
        }

        tx.failure = buildEvmTokenFailure({
          tx,
          call,
          detail,
          replay,
          balanceAtomic,
        });
      }),
    );
  }

  /**
   * 组装代币持仓与流水。代币数据源失败只标 unavailable，主币账单照常返回；
   * 空结果（地址确无代币）与取不到必须分开。
   */
  private async fetchTokenFlow(
    profile: EvmChainProfile,
    address: string,
  ): Promise<TokenFlow> {
    let rawTokenTxs: RoutescanTokenTx[];
    try {
      rawTokenTxs = await this.fetchTokenTxs(profile, address);
    } catch (error: unknown) {
      this.logger.warn(
        `${profile.displayName}代币数据源不可用：${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return emptyFlow('unavailable', profile.config.symbol);
    }

    const transactions = rawTokenTxs.map((tx: RoutescanTokenTx) =>
      classifyEvmTokenTx(tx, address),
    );
    await this.attachTokenFailureDetails(profile, address, transactions);

    // 汇率取不到时返回 null，持仓人民币估值随之一并留空，不影响代币流水
    const usdCnyRate = await this.fiatRate.getUsdCnyRate();

    const contracts = [
      ...new Set(
        rawTokenTxs.map((tx: RoutescanTokenTx) =>
          tx.contractAddress.toLowerCase(),
        ),
      ),
    ];
    const assets = await Promise.all(
      contracts.map(async (contract: string) => {
        const raw = rawTokenTxs.find(
          (tx: RoutescanTokenTx) =>
            tx.contractAddress.toLowerCase() === contract,
        );
        const balanceAtomic = await this.fetchTokenBalance(
          profile,
          address,
          contract,
        ).catch(() => '0');
        const decimals = Number.parseInt(raw?.tokenDecimal ?? '0', 10);
        return buildTokenAsset(
          {
            contractAddress: contract,
            name: raw?.tokenName ?? raw?.tokenSymbol ?? '未知代币',
            symbol: raw?.tokenSymbol ?? '?',
            decimals: Number.isFinite(decimals) && decimals >= 0 ? decimals : 0,
            balanceAtomic,
          },
          { usdCnyRate },
        );
      }),
    ).then((list) => list.filter((asset) => asset.balanceAtomic !== '0'));

    if (assets.length === 0 && transactions.length === 0) {
      return emptyFlow('empty', profile.config.symbol);
    }
    return {
      state: 'ok',
      emptyText: '',
      assets: sortTokenAssets(assets),
      transactions,
    };
  }

  private async fetchTipHeight(profile: EvmChainProfile): Promise<number> {    const { data } = await this.upstream.request<RoutescanProxyResponse>({
      sourceId: profile.sourceId,
      params: this.buildParams(profile, {
        module: 'proxy',
        action: 'eth_blockNumber',
      }),
      label: 'block-number',
    });
    if (data.error) {
      throw new ServiceUnavailableException(
        this.failMessage(
          profile,
          `${profile.displayName}链顶查询失败：${data.error.message}`,
        ),
      );
    }
    const rawHeight = data.result;
    if (typeof rawHeight !== 'string' || !/^0x[0-9a-f]+$/i.test(rawHeight)) {
      throw new ServiceUnavailableException(
        `${profile.displayName}链顶返回格式异常`,
      );
    }
    const height = Number.parseInt(rawHeight, 16);
    if (!Number.isSafeInteger(height) || height <= 0) {
      throw new ServiceUnavailableException(
        `${profile.displayName}链顶返回格式异常`,
      );
    }
    return height;
  }

  private assertAccountStatus<T>(
    profile: EvmChainProfile,
    data: RoutescanResponse<T>,
    label: string,
  ): void {
    if (data.status !== '1') {
      throw new ServiceUnavailableException(
        this.failMessage(
          profile,
          `${label}返回异常：${this.errorMessage(data)}`,
        ),
      );
    }
  }

  private errorMessage<T>(data: RoutescanResponse<T>): string {
    if (typeof data.result === 'string' && data.result) {
      return data.result;
    }
    return data.message || '未知错误';
  }

  private async buildBill(
    profile: EvmChainProfile,
    address: string,
    balanceWei: string,
    rawTxs: RoutescanTx[],
    tipHeight: number,
    tokenFlow: TokenFlow,
  ): Promise<EthAddressBill> {
    const sorted = [...rawTxs].sort(
      (a: RoutescanTx, b: RoutescanTx) =>
        Number(b.timeStamp) - Number(a.timeStamp),
    );
    const txs = sorted
      .slice(0, TX_LIMIT)
      .map((tx: RoutescanTx) => this.normalizeTx(profile, tx, address, tipHeight))
      .filter((tx: EthTxItem | null): tx is EthTxItem => tx !== null);
    await this.attachReplays(profile.chain, txs);

    return {
      chain: profile.chain,
      address,
      balanceWei,
      txCount: txs.length,
      failedCount: txs.filter((tx: EthTxItem) => tx.isError).length,
      confirmedTxs: txs,
      monthlySummaries: this.summarizeMonths(txs),
      tokenFlow,
      tipHeight,
      generatedAt: new Date().toISOString(),
      source: profile.chain === 'bsc' ? 'bscscan' : 'routescan',
      truncated: rawTxs.length > TX_LIMIT,
      dataSourceName: profile.config.dataSourceName,
      dataSourceUrl: profile.config.dataSourceUrl ?? '',
    };
  }

  private normalizeTx(
    profile: EvmChainProfile,
    tx: RoutescanTx,
    address: string,
    tipHeight: number,
  ): EthTxItem | null {
    const from = tx.from.toLowerCase();
    const to = tx.to ? tx.to.toLowerCase() : null;
    const fromSelf = from === address;
    const toSelf = to === address;
    if (!fromSelf && !toSelf) {
      return null;
    }

    const blockHeight = Number(tx.blockNumber);
    const blockTime = Number(tx.timeStamp);
    if (
      !Number.isSafeInteger(blockHeight) ||
      blockHeight <= 0 ||
      !Number.isSafeInteger(blockTime) ||
      blockTime <= 0
    ) {
      throw new ServiceUnavailableException(
        `${profile.displayName}交易时间或区块高度异常`,
      );
    }

    const valueWei = this.parseWei(profile, tx.value, 'value');
    const gasUsed = this.parseWei(profile, tx.gasUsed, 'gasUsed');
    const gasPriceWei = this.parseWei(profile, tx.gasPrice, 'gasPrice');
    const gasFeeWei = gasUsed * gasPriceWei;
    const isError = tx.isError === '1' || tx.txreceipt_status === '0';
    const effectiveValueWei = isError ? 0n : valueWei;
    const direction: BtcDirection =
      fromSelf && toSelf ? 'self' : fromSelf ? 'out' : 'in';
    const hasMethod = Boolean(
      (tx.methodId && tx.methodId !== '0x') || tx.functionName?.trim(),
    );
    const isSpecialInflow =
      toSelf &&
      !fromSelf &&
      !isError &&
      effectiveValueWei > 0n &&
      hasMethod;
    const inflowWei = toSelf ? effectiveValueWei : 0n;
    const outflowWei = fromSelf ? effectiveValueWei + gasFeeWei : 0n;

    return {
      hash: tx.hash,
      direction,
      valueWei: valueWei.toString(),
      inflowWei: inflowWei.toString(),
      outflowWei: outflowWei.toString(),
      netWei: (inflowWei - outflowWei).toString(),
      gasFeeWei: gasFeeWei.toString(),
      feeBearer: fromSelf ? 'self' : toSelf ? 'counterparty' : 'none',
      isSpecialInflow,
      isError,
      confirmations: Math.max(1, tipHeight - blockHeight + 1),
      from,
      to,
      gasLimit: this.parseWei(profile, tx.gas, 'gas').toString(),
      gasUsed: gasUsed.toString(),
      gasPriceWei: gasPriceWei.toString(),
      blockTime,
      blockHeight,
      nonce: tx.nonce,
      methodId: tx.methodId && tx.methodId !== '0x' ? tx.methodId : null,
      functionName: tx.functionName?.trim() || null,
      input: tx.input?.trim() || null,
    };
  }

  private gasExhausted(tx: EthTxItem): boolean {
    try {
      const used = BigInt(tx.gasUsed);
      const limit = BigInt(tx.gasLimit);
      return limit > 0n && used >= limit;
    } catch {
      return false;
    }
  }

  /** 对失败交易在原块高做链上重放，结果挂到 tx.replay；取不到不抛错 */
  private async attachReplays(chain: string, txs: EthTxItem[]): Promise<void> {
    const failed = txs.filter((tx) => tx.isError).slice(0, MAX_REPLAY);
    await Promise.all(
      failed.map(async (tx) => {
        const replay = await this.replayClient.replay(chain, {
          hash: tx.hash,
          from: tx.from,
          to: tx.to,
          input: tx.input,
          valueWei: tx.valueWei,
          gasLimit: tx.gasLimit,
          blockHeight: tx.blockHeight,
          gasExhausted: this.gasExhausted(tx),
        });
        tx.replay = this.toReplayInfo(replay);
      }),
    );
  }

  private toReplayInfo(result: ReplayResult): ReplayFailureInfo {
    if (result.status === 'reverted') {
      return {
        status: 'reverted',
        category: result.decoded.category,
        selector: result.decoded.selector,
        rawMessage: result.decoded.rawMessage,
        panicCode: result.decoded.panicCode,
        what: result.decoded.what,
        why: result.decoded.why,
        action: result.decoded.action,
      };
    }
    return {
      status: result.status,
      category: null,
      selector: null,
      rawMessage: null,
      panicCode: null,
      what: '',
      why: '',
      action: '',
    };
  }

  private parseWei(
    profile: EvmChainProfile,
    value: string,
    field: string,
  ): bigint {
    try {
      return BigInt(value || '0');
    } catch {
      throw new ServiceUnavailableException(
        `${profile.displayName}交易字段 ${field} 格式异常`,
      );
    }
  }

  private summarizeMonths(txs: EthTxItem[]): EthMonthlySummary[] {
    const buckets = new Map<string, MonthBucket>();
    for (const tx of txs) {
      const month = formatShanghaiMonth(tx.blockTime);
      const bucket = buckets.get(month) ?? {
        txCount: 0,
        failedCount: 0,
        incomeWei: 0n,
        specialInflowWei: 0n,
        specialInflowCount: 0,
        expenseWei: 0n,
        selfCount: 0,
        selfWei: 0n,
        gasFeeWei: 0n,
        netWei: 0n,
      };
      if (tx.isError) {
        bucket.failedCount += 1;
      } else {
        bucket.txCount += 1;
      }
      if (tx.feeBearer === 'self') {
        bucket.gasFeeWei += BigInt(tx.gasFeeWei);
      }
      if (!tx.isError) {
        if (tx.direction === 'in') {
          if (tx.isSpecialInflow) {
            bucket.specialInflowWei += BigInt(tx.inflowWei);
            bucket.specialInflowCount += 1;
          } else {
            bucket.incomeWei += BigInt(tx.inflowWei);
          }
        } else if (tx.direction === 'out') {
          bucket.expenseWei += BigInt(tx.outflowWei);
        } else {
          bucket.selfCount += 1;
          bucket.selfWei += BigInt(tx.valueWei);
        }
      } else if (tx.direction === 'out') {
        bucket.expenseWei += BigInt(tx.outflowWei);
      }
      bucket.netWei += BigInt(tx.netWei);
      buckets.set(month, bucket);
    }

    return Array.from(buckets.entries())
      .sort(([a]: [string, MonthBucket], [b]: [string, MonthBucket]) =>
        b.localeCompare(a),
      )
      .map(([month, bucket]: [string, MonthBucket]) => ({
        month,
        txCount: bucket.txCount,
        failedCount: bucket.failedCount,
        incomeWei: bucket.incomeWei.toString(),
        specialInflowWei: bucket.specialInflowWei.toString(),
        specialInflowCount: bucket.specialInflowCount,
        expenseWei: bucket.expenseWei.toString(),
        selfCount: bucket.selfCount,
        selfWei: bucket.selfWei.toString(),
        gasFeeWei: bucket.gasFeeWei.toString(),
        netWei: bucket.netWei.toString(),
      }));
  }

  private writeCache(cacheKey: string, bill: EthAddressBill): void {
    this.cache.delete(cacheKey);
    const storedAt = Date.now();
    this.cache.set(cacheKey, {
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
