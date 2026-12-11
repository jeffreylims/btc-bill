import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { isAxiosError } from 'axios';

import type {
  BtcAddressBill,
  BtcAddressStats,
  BtcAddressType,
  BtcDirection,
  BtcFiatValuation,
  BtcMempoolSnapshot,
  BtcMonthlySummary,
  BtcTxAddress,
  BtcTxItem,
  UpstreamSourceId,
} from '@shared/api.interface';
import { checkBtcAddress } from '@shared/btc-address';

import {
  UpstreamContextService,
  maskAddress,
} from '@server/modules/upstream/upstream-context.service';
import {
  UpstreamRequestService,
  UpstreamUnavailableError,
} from '@server/modules/upstream/upstream-request.service';

import {
  ESPLORA_SOURCES,
  EsploraAddressInfo,
  EsploraAddressStats,
  EsploraSource,
  EsploraTx,
} from './esplora.types';

const CACHE_TTL_MS = 60_000;
/** 上游最终失败时，写入后 30 分钟内的缓存仍可兜底 */
const STALE_TTL_MS = 30 * 60 * 1000;
const CACHE_LIMIT = 50;
const FIAT_PRICE_CACHE_TTL_MS = 60_000;
const FIAT_PRICE_FAILURE_TTL_MS = 30_000;
const FIAT_PRICE_TIMEOUT_MS = 4_000;
const SATS_PER_BTC = 100_000_000;
const MEMPOOL_PRICES_URL = `${process.env.BTC_PRIMARY_BASE_URL?.trim() || 'https://mempool.space/api'}/v1/prices`;
const USD_CNY_URL = 'https://open.er-api.com/v6/latest/USD';
const SHANGHAI_OFFSET_SECONDS = 8 * 60 * 60;
/** BIP125：输入 sequence 小于 0xfffffffe 即发出可替换信号 */
const RBF_SEQUENCE_THRESHOLD = 0xfffffffe;

/** Esplora 双节点与上游源 id 的对应关系，主备顺序仍由 ESPLORA_SOURCES 决定 */
const SOURCE_ID_BY_NAME: Record<EsploraSource['name'], UpstreamSourceId> = {
  'mempool.space': 'btc-primary',
  'blockstream.info': 'btc-backup',
};

interface CachedBill {
  expiresAt: number;
  /** 缓存写入时间，用于过期兜底时算出数据有多旧 */
  storedAt: number;
  bill: BtcAddressBill;
}

interface FiatPriceQuote {
  usdPerBtc: number;
  usdCnyRate: number;
  pricedAt: string;
}

interface CachedFiatPrice {
  expiresAt: number;
  quote: FiatPriceQuote | null;
}

interface MempoolPriceResponse {
  USD?: number;
}

interface UsdCnyResponse {
  result?: string;
  rates?: {
    CNY?: number;
  };
}

interface ChainSnapshot {
  source: EsploraSource['name'];
  address: EsploraAddressInfo;
  txs: EsploraTx[];
  tipHeight: number;
  mempoolTimes: Record<string, number>;
}

@Injectable()
export class BtcService {
  private readonly logger = new Logger(BtcService.name);
  private readonly cache = new Map<string, CachedBill>();
  private fiatPriceCache: CachedFiatPrice | null = null;
  private fiatPriceInFlight: Promise<FiatPriceQuote | null> | null = null;

  constructor(
    private readonly httpService: HttpService,
    private readonly upstream: UpstreamRequestService,
    private readonly upstreamContext: UpstreamContextService,
  ) {}

  async getAddressBill(
    rawAddress: string,
    bypassCache = false,
  ): Promise<BtcAddressBill> {
    const check = checkBtcAddress(rawAddress);
    if (check.ok === false) {
      throw new BadRequestException(check.message);
    }

    const { normalized, type } = check.parsed;

    return this.upstreamContext.run(async () => {
      const startedAt = Date.now();
      const cached = this.cache.get(normalized);

      if (!bypassCache && cached && cached.expiresAt > Date.now()) {
        this.upstreamContext.logQuery({
          chain: 'btc',
          address: normalized,
          durationMs: Date.now() - startedAt,
          cacheHit: true,
          stale: false,
        });
        return cached.bill;
      }

      try {
        const [snapshot, fiatQuote] = await Promise.all([
          this.fetchSnapshot(normalized),
          this.getFiatPriceQuote(),
        ]);
        const bill = this.buildBill(normalized, type, snapshot, fiatQuote);
        this.remember(normalized, bill);
        this.upstreamContext.logQuery({
          chain: 'btc',
          address: normalized,
          durationMs: Date.now() - startedAt,
          cacheHit: false,
          stale: false,
        });
        return bill;
      } catch (error: unknown) {
        const staleBill =
          error instanceof BadRequestException
            ? null
            : this.readStaleBill(normalized);
        if (staleBill !== null) {
          this.upstreamContext.logQuery({
            chain: 'btc',
            address: normalized,
            durationMs: Date.now() - startedAt,
            cacheHit: false,
            stale: true,
          });
          return staleBill;
        }

        this.upstreamContext.logQuery({
          chain: 'btc',
          address: normalized,
          durationMs: Date.now() - startedAt,
          cacheHit: false,
          stale: false,
        });
        if (error instanceof BadRequestException) {
          throw error;
        }
        if (error instanceof ServiceUnavailableException) {
          throw error;
        }
        throw this.toServiceUnavailable(error);
      }
    });
  }

  async getMempoolSnapshot(rawAddress: string): Promise<BtcMempoolSnapshot> {
    const check = checkBtcAddress(rawAddress);
    if (check.ok === false) {
      throw new BadRequestException(check.message);
    }

    const { normalized } = check.parsed;
    let lastError: unknown = null;

    for (const source of ESPLORA_SOURCES) {
      try {
        const sourceId = SOURCE_ID_BY_NAME[source.name];
        const [addressResponse, txResponse] = await Promise.all([
          this.upstream.request<EsploraAddressInfo>({
            sourceId,
            path: `/address/${normalized}`,
            label: 'address',
          }),
          this.upstream.request<EsploraTx[]>({
            sourceId,
            path: `/address/${normalized}/txs/mempool`,
            label: 'mempool-txs',
          }),
        ]);

        const txs = Array.isArray(txResponse.data) ? txResponse.data : [];
        const pendingTxids = txs
          .filter((tx: EsploraTx) => tx.status?.confirmed !== true)
          .map((tx: EsploraTx) => tx.txid);

        return {
          address: normalized,
          pendingTxids,
          mempoolTxCount:
            addressResponse.data.mempool_stats?.tx_count ??
            pendingTxids.length,
          generatedAt: new Date().toISOString(),
          source: source.name,
        };
      } catch (error: unknown) {
        if (
          error instanceof UpstreamUnavailableError &&
          error.upstreamStatus === 400
        ) {
          throw new BadRequestException(
            '地址格式不对，请检查后重试',
          );
        }
        lastError = error;
        this.logger.warn(
          `${source.name} 拉取 ${maskAddress(normalized)} 待打包交易失败：${this.describeError(error)}`,
        );
      }
    }

    this.logger.error(
      `所有公开节点均不可用，最后错误：${this.describeError(lastError)}`,
    );
    throw this.toServiceUnavailable(lastError);
  }

  private async getFiatPriceQuote(): Promise<FiatPriceQuote | null> {
    const now = Date.now();
    if (this.fiatPriceCache && this.fiatPriceCache.expiresAt > now) {
      return this.fiatPriceCache.quote;
    }
    if (this.fiatPriceInFlight) {
      return this.fiatPriceInFlight;
    }

    const inFlight = this.fetchFiatPriceQuote()
      .then((quote: FiatPriceQuote | null) => {
        this.fiatPriceCache = {
          quote,
          expiresAt:
            Date.now() +
            (quote === null
              ? FIAT_PRICE_FAILURE_TTL_MS
              : FIAT_PRICE_CACHE_TTL_MS),
        };
        return quote;
      })
      .finally(() => {
        this.fiatPriceInFlight = null;
      });
    this.fiatPriceInFlight = inFlight;
    return inFlight;
  }

  private async fetchFiatPriceQuote(): Promise<FiatPriceQuote | null> {
    try {
      const [priceResponse, fxResponse] = await Promise.all([
        firstValueFrom(
          this.httpService.get<MempoolPriceResponse>(MEMPOOL_PRICES_URL, {
            timeout: FIAT_PRICE_TIMEOUT_MS,
          }),
        ),
        firstValueFrom(
          this.httpService.get<UsdCnyResponse>(USD_CNY_URL, {
            timeout: FIAT_PRICE_TIMEOUT_MS,
          }),
        ),
      ]);

      const usdPerBtc = Number(priceResponse.data?.USD);
      const usdCnyRate = Number(fxResponse.data?.rates?.CNY);
      if (
        fxResponse.data?.result !== 'success' ||
        !Number.isFinite(usdPerBtc) ||
        usdPerBtc <= 0 ||
        !Number.isFinite(usdCnyRate) ||
        usdCnyRate <= 0
      ) {
        throw new Error('价格接口返回内容不完整');
      }

      return {
        usdPerBtc,
        usdCnyRate,
        pricedAt: new Date().toISOString(),
      };
    } catch (error: unknown) {
      this.logger.warn(
        `法币价格获取失败，本次隐藏估值：${this.describeError(error)}`,
      );
      return null;
    }
  }

  private toFiatValuation(
    balanceSat: number,
    quote: FiatPriceQuote,
  ): BtcFiatValuation {
    const btcBalance = balanceSat / SATS_PER_BTC;
    return {
      usd: this.roundFiat(btcBalance * quote.usdPerBtc),
      cny: this.roundFiat(btcBalance * quote.usdPerBtc * quote.usdCnyRate),
      usdPerBtc: quote.usdPerBtc,
      usdCnyRate: quote.usdCnyRate,
      pricedAt: quote.pricedAt,
    };
  }

  private roundFiat(value: number): number {
    return Math.round(value * 100) / 100;
  }

  private async fetchSnapshot(address: string): Promise<ChainSnapshot> {
    let lastError: unknown = null;

    for (const source of ESPLORA_SOURCES) {
      try {
        const sourceId = SOURCE_ID_BY_NAME[source.name];
        const [addressResponse, txResponse, tipResponse] = await Promise.all([
          this.upstream.request<EsploraAddressInfo>({
            sourceId,
            path: `/address/${address}`,
            label: 'address',
          }),
          this.upstream.request<EsploraTx[]>({
            sourceId,
            path: `/address/${address}/txs`,
            label: 'txs',
          }),
          this.upstream
            .request<string>({
              sourceId,
              path: '/blocks/tip/height',
              label: 'tip-height',
            })
            .catch(() => null),
        ]);

        const txs = Array.isArray(txResponse.data) ? txResponse.data : [];
        const pendingTxids = txs
          .filter((tx: EsploraTx) => tx.status?.confirmed !== true)
          .map((tx: EsploraTx) => tx.txid);
        const mempoolTimes = await this.fetchMempoolTimes(
          sourceId,
          pendingTxids,
        );
        return {
          source: source.name,
          address: addressResponse.data,
          txs,
          tipHeight: this.resolveTipHeight(tipResponse?.data, txs),
          mempoolTimes,
        };
      } catch (error: unknown) {
        if (
          error instanceof UpstreamUnavailableError &&
          error.upstreamStatus === 400
        ) {
          throw new BadRequestException(
            '地址格式不对，请检查后重试',
          );
        }
        lastError = error;
        this.logger.warn(
          `${source.name} 拉取 ${maskAddress(address)} 失败：${this.describeError(error)}`,
        );
      }
    }

    this.logger.error(
      `所有公开节点均不可用，最后错误：${this.describeError(lastError)}`,
    );
    throw this.toServiceUnavailable(lastError);
  }

  private buildBill(
    address: string,
    addressType: BtcAddressType,
    snapshot: ChainSnapshot,
    fiatQuote: FiatPriceQuote | null,
  ): BtcAddressBill {
    const chainStats = this.toStats(snapshot.address.chain_stats);
    const mempoolStats = this.toStats(snapshot.address.mempool_stats);
    const confirmedTxs: BtcTxItem[] = [];
    const pendingTxs: BtcTxItem[] = [];

    for (const tx of snapshot.txs) {
      const item = this.normalizeTx(
        tx,
        address,
        snapshot.tipHeight,
        snapshot.mempoolTimes[tx.txid] ?? null,
      );
      if (item === null) {
        continue;
      }
      if (item.confirmed) {
        confirmedTxs.push(item);
      } else {
        pendingTxs.push(item);
      }
    }

    confirmedTxs.sort(
      (a: BtcTxItem, b: BtcTxItem) => (b.blockTime ?? 0) - (a.blockTime ?? 0),
    );
    pendingTxs.sort((a: BtcTxItem, b: BtcTxItem) => {
      if (a.mempoolSeenAt !== null && b.mempoolSeenAt !== null) {
        return b.mempoolSeenAt - a.mempoolSeenAt;
      }
      if (a.mempoolSeenAt !== null) {
        return -1;
      }
      if (b.mempoolSeenAt !== null) {
        return 1;
      }
      return 0;
    });

    const balanceSat = chainStats.fundedSat - chainStats.spentSat;

    return {
      chain: 'btc',
      address,
      addressType,
      chainStats,
      mempoolStats,
      balanceSat,
      fiatValuation:
        fiatQuote === null
          ? null
          : this.toFiatValuation(balanceSat, fiatQuote),
      confirmedTxs,
      pendingTxs,
      monthlySummaries: this.summarizeMonths(confirmedTxs),
      tipHeight: snapshot.tipHeight,
      generatedAt: new Date().toISOString(),
      source: snapshot.source,
      truncated:
        chainStats.txCount > confirmedTxs.length ||
        mempoolStats.txCount > pendingTxs.length,
      dataSourceName: 'mempool.space / blockstream.info',
    };
  }

  private normalizeTx(
    tx: EsploraTx,
    address: string,
    tipHeight: number,
    mempoolSeenAt: number | null,
  ): BtcTxItem | null {
    const inflowSat = (tx.vout ?? []).reduce(
      (total: number, output) =>
        this.matchesAddress(output.scriptpubkey_address, address)
          ? total + (output.value ?? 0)
          : total,
      0,
    );

    const outflowSat = (tx.vin ?? []).reduce(
      (total: number, input) =>
        this.matchesAddress(input.prevout?.scriptpubkey_address, address)
          ? total + (input.prevout?.value ?? 0)
          : total,
      0,
    );

    if (inflowSat === 0 && outflowSat === 0) {
      return null;
    }

    let direction: BtcDirection = 'in';
    if (outflowSat > 0 && inflowSat > 0) {
      direction = 'self';
    } else if (outflowSat > 0) {
      direction = 'out';
    }

    const confirmed = tx.status?.confirmed === true;
    const blockHeight = confirmed ? (tx.status.block_height ?? null) : null;
    const feeSat = tx.fee ?? 0;
    const isCoinbase = (tx.vin ?? []).some(
      (input) => input.is_coinbase === true,
    );
    const rbfSignaled =
      !confirmed &&
      !isCoinbase &&
      (tx.vin ?? []).some(
        (input) =>
          typeof input.sequence === 'number' &&
          input.sequence < RBF_SEQUENCE_THRESHOLD,
      );

    return {
      txid: tx.txid,
      direction,
      inflowSat,
      outflowSat,
      changeSat: direction === 'self' ? inflowSat : 0,
      netSat: inflowSat - outflowSat,
      feeSat,
      feeBearer: isCoinbase
        ? 'none'
        : direction === 'in'
          ? 'counterparty'
          : 'self',
      isCoinbase,
      rbfSignaled,
      confirmed,
      confirmations:
        confirmed && blockHeight !== null
          ? Math.max(1, tipHeight - blockHeight + 1)
          : 0,
      inputAddresses: this.collectInputAddresses(tx, address),
      outputAddresses: this.collectOutputAddresses(tx, address),
      blockTime: confirmed ? (tx.status.block_time ?? null) : null,
      blockHeight,
      mempoolSeenAt: confirmed ? null : mempoolSeenAt,
    };
  }

  private matchesAddress(
    candidate: string | undefined,
    address: string,
  ): boolean {
    if (!candidate) {
      return false;
    }
    return address.startsWith('bc1')
      ? candidate.toLowerCase() === address.toLowerCase()
      : candidate === address;
  }

  private collectInputAddresses(
    tx: EsploraTx,
    address: string,
  ): BtcTxAddress[] {
    const grouped = new Map<string, BtcTxAddress>();

    for (const input of tx.vin ?? []) {
      const raw = input.prevout?.scriptpubkey_address;
      if (!raw) {
        continue;
      }
      const check = checkBtcAddress(raw);
      if (check.ok === false) {
        continue;
      }
      const key = check.parsed.normalized;
      const valueSat = input.prevout?.value ?? 0;
      const existing = grouped.get(key);
      if (existing) {
        existing.valueSat += valueSat;
      } else {
        grouped.set(key, {
          address: key,
          type: check.parsed.type,
          valueSat,
          isSelf: this.matchesAddress(key, address),
        });
      }
    }

    return Array.from(grouped.values()).sort(
      (a: BtcTxAddress, b: BtcTxAddress) => {
        if (a.isSelf !== b.isSelf) {
          return a.isSelf ? -1 : 1;
        }
        return b.valueSat - a.valueSat;
      },
    );
  }

  private collectOutputAddresses(
    tx: EsploraTx,
    address: string,
  ): BtcTxAddress[] {
    const grouped = new Map<string, BtcTxAddress>();

    for (const output of tx.vout ?? []) {
      const raw = output.scriptpubkey_address;
      if (!raw) {
        continue;
      }
      const check = checkBtcAddress(raw);
      if (check.ok === false) {
        continue;
      }
      const key = check.parsed.normalized;
      const valueSat = output.value ?? 0;
      const existing = grouped.get(key);
      if (existing) {
        existing.valueSat += valueSat;
      } else {
        grouped.set(key, {
          address: key,
          type: check.parsed.type,
          valueSat,
          isSelf: this.matchesAddress(key, address),
        });
      }
    }

    return Array.from(grouped.values()).sort(
      (a: BtcTxAddress, b: BtcTxAddress) => {
        if (a.isSelf !== b.isSelf) {
          return a.isSelf ? -1 : 1;
        }
        return b.valueSat - a.valueSat;
      },
    );
  }

  private async fetchMempoolTimes(
    sourceId: UpstreamSourceId,
    txids: string[],
  ): Promise<Record<string, number>> {
    if (sourceId !== 'btc-primary' || txids.length === 0) {
      return {};
    }

    try {
      const params = new URLSearchParams();
      for (const txid of txids) {
        params.append('txId[]', txid);
      }
      const response = await this.upstream.request<number[]>({
        sourceId,
        path: `/v1/transaction-times?${params.toString()}`,
        label: 'mempool-tx-times',
      });
      const times = Array.isArray(response.data) ? response.data : [];
      if (times.length !== txids.length) {
        return {};
      }
      const result: Record<string, number> = {};
      txids.forEach((txid: string, index: number) => {
        const value = times[index];
        if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
          result[txid] = value;
        }
      });
      return result;
    } catch (error: unknown) {
      this.logger.debug(
        `${sourceId} 拉取待打包时间失败：${this.describeError(error)}`,
      );
      return {};
    }
  }

  private resolveTipHeight(rawTip: unknown, txs: EsploraTx[]): number {
    if (typeof rawTip === 'number' && Number.isFinite(rawTip) && rawTip > 0) {
      return Math.round(rawTip);
    }
    const parsed = Number.parseInt(
      typeof rawTip === 'string' ? rawTip.trim() : '',
      10,
    );
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }

    let maxHeight = 0;
    for (const tx of txs) {
      const height = tx.status?.block_height ?? 0;
      if (tx.status?.confirmed === true && height > maxHeight) {
        maxHeight = height;
      }
    }
    return maxHeight;
  }

  private summarizeMonths(txs: BtcTxItem[]): BtcMonthlySummary[] {
    const buckets = new Map<string, BtcMonthlySummary>();

    for (const tx of txs) {
      if (tx.blockTime === null) {
        continue;
      }
      const month = this.toShanghaiMonth(tx.blockTime);
      const current = buckets.get(month) ?? {
        month,
        txCount: 0,
        coinbaseCount: 0,
        incomeSat: 0,
        coinbaseSat: 0,
        expenseSat: 0,
        netSat: 0,
      };
      current.txCount += 1;
      if (tx.isCoinbase) {
        current.coinbaseCount += 1;
        current.coinbaseSat += tx.inflowSat;
      } else {
        current.incomeSat += tx.inflowSat;
      }
      current.expenseSat += tx.outflowSat;
      current.netSat =
        current.incomeSat + current.coinbaseSat - current.expenseSat;
      buckets.set(month, current);
    }

    return Array.from(buckets.values()).sort(
      (a: BtcMonthlySummary, b: BtcMonthlySummary) =>
        a.month < b.month ? 1 : -1,
    );
  }

  private toShanghaiMonth(unixSeconds: number): string {
    return new Date((unixSeconds + SHANGHAI_OFFSET_SECONDS) * 1000)
      .toISOString()
      .slice(0, 7);
  }

  private toStats(stats?: EsploraAddressStats): BtcAddressStats {
    return {
      fundedSat: stats?.funded_txo_sum ?? 0,
      spentSat: stats?.spent_txo_sum ?? 0,
      txCount: stats?.tx_count ?? 0,
      utxoCount: Math.max(
        0,
        (stats?.funded_txo_count ?? 0) - (stats?.spent_txo_count ?? 0),
      ),
    };
  }

  private remember(address: string, bill: BtcAddressBill): void {
    if (this.cache.size >= CACHE_LIMIT) {
      const oldest = this.cache.keys().next();
      if (oldest.done !== true) {
        this.cache.delete(oldest.value);
      }
    }
    const storedAt = Date.now();
    this.cache.set(address, {
      storedAt,
      expiresAt: storedAt + CACHE_TTL_MS,
      bill,
    });
  }

  /** 上游最终失败时用 30 分钟内的缓存兜底：深拷贝旧账单，不污染缓存对象 */
  private readStaleBill(address: string): BtcAddressBill | null {
    const cached = this.cache.get(address);
    if (!cached) {
      return null;
    }
    const ageMs = Date.now() - cached.storedAt;
    if (ageMs > STALE_TTL_MS) {
      return null;
    }
    return {
      ...structuredClone(cached.bill),
      stale: true,
      cachedAgeSeconds: Math.max(0, Math.round(ageMs / 1000)),
    };
  }

  /** 上游失败统一转成一句人话，不暴露技术栈与状态码 */
  private toServiceUnavailable(error: unknown): ServiceUnavailableException {
    if (error instanceof UpstreamUnavailableError) {
      return new ServiceUnavailableException(error.userMessage);
    }
    return new ServiceUnavailableException(
      '链上数据服务暂时不可用，请稍后重试',
    );
  }

  private describeError(error: unknown): string {
    if (isAxiosError(error)) {
      const status = error.response?.status ?? 'no-status';
      return `${error.code ?? 'HTTP'} ${status} ${error.message}`;
    }
    return error instanceof Error ? error.message : String(error);
  }
}
