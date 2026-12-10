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
  BtcMonthlySummary,
  BtcTxInputAddress,
  BtcTxItem,
} from '@shared/api.interface';
import { checkBtcAddress } from '@shared/btc-address';

import {
  ESPLORA_SOURCES,
  EsploraAddressInfo,
  EsploraAddressStats,
  EsploraSource,
  EsploraTx,
} from './esplora.types';

const CACHE_TTL_MS = 60_000;
const CACHE_LIMIT = 50;
const CONFIRMED_BATCH_LIMIT = 25;
const PENDING_BATCH_LIMIT = 50;
const SHANGHAI_OFFSET_SECONDS = 8 * 60 * 60;

interface CachedBill {
  expiresAt: number;
  bill: BtcAddressBill;
}

interface ChainSnapshot {
  source: EsploraSource['name'];
  address: EsploraAddressInfo;
  txs: EsploraTx[];
  tipHeight: number;
}

@Injectable()
export class BtcService {
  private readonly logger = new Logger(BtcService.name);
  private readonly cache = new Map<string, CachedBill>();

  constructor(private readonly httpService: HttpService) {}

  async getAddressBill(rawAddress: string): Promise<BtcAddressBill> {
    const check = checkBtcAddress(rawAddress);
    if (check.ok === false) {
      throw new BadRequestException(check.message);
    }

    const { normalized, type } = check.parsed;
    const cached = this.cache.get(normalized);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.bill;
    }

    const snapshot = await this.fetchSnapshot(normalized);
    const bill = this.buildBill(normalized, type, snapshot);
    this.remember(normalized, bill);
    return bill;
  }

  private async fetchSnapshot(address: string): Promise<ChainSnapshot> {
    let lastError: unknown = null;

    for (const source of ESPLORA_SOURCES) {
      try {
        const [addressResponse, txResponse, tipResponse] = await Promise.all([
          firstValueFrom(
            this.httpService.get<EsploraAddressInfo>(
              `${source.baseUrl}/address/${address}`,
            ),
          ),
          firstValueFrom(
            this.httpService.get<EsploraTx[]>(
              `${source.baseUrl}/address/${address}/txs`,
            ),
          ),
          firstValueFrom(
            this.httpService.get<string>(
              `${source.baseUrl}/blocks/tip/height`,
              { responseType: 'text' },
            ),
          ).catch(() => null),
        ]);

        const txs = Array.isArray(txResponse.data) ? txResponse.data : [];
        return {
          source: source.name,
          address: addressResponse.data,
          txs,
          tipHeight: this.resolveTipHeight(tipResponse?.data, txs),
        };
      } catch (error: unknown) {
        if (isAxiosError(error) && error.response?.status === 400) {
          throw new BadRequestException(
            '链上浏览器无法识别这个地址，请检查后重试',
          );
        }
        lastError = error;
        this.logger.warn(
          `${source.name} 拉取 ${address} 失败：${this.describeError(error)}`,
        );
      }
    }

    this.logger.error(
      `所有公开节点均不可用，最后错误：${this.describeError(lastError)}`,
    );
    throw new ServiceUnavailableException('链上数据服务暂时不可用，请稍后重试');
  }

  private buildBill(
    address: string,
    addressType: BtcAddressType,
    snapshot: ChainSnapshot,
  ): BtcAddressBill {
    const chainStats = this.toStats(snapshot.address.chain_stats);
    const mempoolStats = this.toStats(snapshot.address.mempool_stats);
    const confirmedTxs: BtcTxItem[] = [];
    const pendingTxs: BtcTxItem[] = [];

    for (const tx of snapshot.txs) {
      const item = this.normalizeTx(tx, address, snapshot.tipHeight);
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

    return {
      address,
      addressType,
      chainStats,
      mempoolStats,
      balanceSat: chainStats.fundedSat - chainStats.spentSat,
      confirmedTxs,
      pendingTxs,
      monthlySummaries: this.summarizeMonths(confirmedTxs),
      tipHeight: snapshot.tipHeight,
      generatedAt: new Date().toISOString(),
      source: snapshot.source,
      truncated:
        confirmedTxs.length >= CONFIRMED_BATCH_LIMIT ||
        pendingTxs.length >= PENDING_BATCH_LIMIT,
    };
  }

  private normalizeTx(
    tx: EsploraTx,
    address: string,
    tipHeight: number,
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

    return {
      txid: tx.txid,
      direction,
      inflowSat,
      outflowSat,
      changeSat: direction === 'self' ? inflowSat : 0,
      netSat: inflowSat - outflowSat,
      feeSat,
      feeBearer: direction === 'in' ? 'counterparty' : 'self',
      confirmed,
      confirmations:
        confirmed && blockHeight !== null
          ? Math.max(1, tipHeight - blockHeight + 1)
          : 0,
      inputAddresses: this.collectInputAddresses(tx, address),
      blockTime: confirmed ? (tx.status.block_time ?? null) : null,
      blockHeight,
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
  ): BtcTxInputAddress[] {
    const grouped = new Map<string, BtcTxInputAddress>();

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
      (a: BtcTxInputAddress, b: BtcTxInputAddress) => {
        if (a.isSelf !== b.isSelf) {
          return a.isSelf ? -1 : 1;
        }
        return b.valueSat - a.valueSat;
      },
    );
  }

  private resolveTipHeight(rawTip: unknown, txs: EsploraTx[]): number {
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
        incomeSat: 0,
        expenseSat: 0,
        netSat: 0,
      };
      current.txCount += 1;
      current.incomeSat += tx.inflowSat;
      current.expenseSat += tx.outflowSat;
      current.netSat = current.incomeSat - current.expenseSat;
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
    this.cache.set(address, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      bill,
    });
  }

  private describeError(error: unknown): string {
    if (isAxiosError(error)) {
      const status = error.response?.status ?? 'no-status';
      return `${error.code ?? 'HTTP'} ${status} ${error.message}`;
    }
    return error instanceof Error ? error.message : String(error);
  }
}
