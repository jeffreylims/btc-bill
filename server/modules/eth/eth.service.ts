import { HttpService } from '@nestjs/axios';
import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';

import type {
  BtcDirection,
  EthAddressBill,
  EthMonthlySummary,
  EthTxItem,
} from '@shared/api.interface';
import { checkEthAddress } from '@shared/eth-address';
import { ETH_CHAIN_CONFIG } from '@server/modules/chain/chain.config';

import type {
  RoutescanProxyResponse,
  RoutescanResponse,
  RoutescanTx,
} from './routescan.types';

const CACHE_TTL_MS = 60_000;
const CACHE_LIMIT = 50;
const TX_LIMIT = 50;
const TX_PROBE_LIMIT = 51;
const REQUEST_TIMEOUT_MS = 15_000;
const MAX_RETRIES = 2;
const RETRY_BASE_MS = 500;

interface CacheEntry {
  bill: EthAddressBill;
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

@Injectable()
export class EthService {
  private readonly logger = new Logger(EthService.name);
  private readonly cache = new Map<string, CacheEntry>();

  constructor(private readonly httpService: HttpService) {}

  async getAddressBill(
    rawAddress: string,
    bypassCache = false,
  ): Promise<EthAddressBill> {
    const check = checkEthAddress(rawAddress);
    if (check.ok === false) {
      throw new BadRequestException(check.message);
    }
    const address = check.address;
    const cached = this.cache.get(address);
    if (!bypassCache && cached && cached.expiresAt > Date.now()) {
      return cached.bill;
    }

    try {
      const [balanceWei, rawTxs, tipHeight] = await Promise.all([
        this.fetchBalance(address),
        this.fetchTransactions(address),
        this.fetchTipHeight(),
      ]);
      const bill = this.buildBill(address, balanceWei, rawTxs, tipHeight);
      this.writeCache(address, bill);
      return bill;
    } catch (error) {
      this.logger.error(
        `ETH 账单查询失败：${address}`,
        error instanceof Error ? error.stack : String(error),
      );
      if (
        error instanceof BadRequestException ||
        error instanceof ServiceUnavailableException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException(
        '以太坊数据服务暂时不可用，请稍后重试',
      );
    }
  }

  private async fetchBalance(address: string): Promise<string> {
    const data = await this.request<RoutescanResponse<string>>({
      module: 'account',
      action: 'balance',
      address,
      tag: 'latest',
    });
    this.assertAccountStatus(data, '以太坊余额');
    if (typeof data.result !== 'string') {
      throw new ServiceUnavailableException('以太坊余额返回格式异常');
    }
    try {
      return BigInt(data.result).toString();
    } catch {
      throw new ServiceUnavailableException('以太坊余额返回格式异常');
    }
  }

  private async fetchTransactions(address: string): Promise<RoutescanTx[]> {
    const data = await this.request<RoutescanResponse<RoutescanTx[] | string>>({
      module: 'account',
      action: 'txlist',
      address,
      page: 1,
      offset: TX_PROBE_LIMIT,
      sort: 'desc',
    });
    if (data.status === '0') {
      if (data.message?.toLowerCase().includes('no transactions')) {
        return [];
      }
      throw new ServiceUnavailableException(
        `以太坊交易列表返回异常：${this.errorMessage(data)}`,
      );
    }
    this.assertAccountStatus(data, '以太坊交易列表');
    if (!Array.isArray(data.result)) {
      throw new ServiceUnavailableException('以太坊交易列表返回格式异常');
    }
    return data.result;
  }

  private async fetchTipHeight(): Promise<number> {
    const data = await this.request<RoutescanProxyResponse>({
      module: 'proxy',
      action: 'eth_blockNumber',
    });
    if (data.error) {
      throw new ServiceUnavailableException(
        `以太坊链顶查询失败：${data.error.message}`,
      );
    }
    const rawHeight = data.result;
    if (typeof rawHeight !== 'string' || !/^0x[0-9a-f]+$/i.test(rawHeight)) {
      throw new ServiceUnavailableException('以太坊链顶返回格式异常');
    }
    const height = Number.parseInt(rawHeight, 16);
    if (!Number.isSafeInteger(height) || height <= 0) {
      throw new ServiceUnavailableException('以太坊链顶返回格式异常');
    }
    return height;
  }

  private async request<T>(
    params: Record<string, string | number>,
  ): Promise<T> {
    const baseUrl = ETH_CHAIN_CONFIG.dataSourceUrl;
    if (!baseUrl) {
      throw new ServiceUnavailableException('以太坊数据源未配置');
    }

    let lastError: unknown;
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
      try {
        const response = await firstValueFrom(
          this.httpService.get<T>(baseUrl, {
            params,
            timeout: REQUEST_TIMEOUT_MS,
          }),
        );
        return response.data;
      } catch (error) {
        lastError = error;
        const status = isAxiosError(error)
          ? error.response?.status
          : undefined;
        const retryable =
          status === 429 ||
          status === undefined ||
          (status >= 500 && status <= 599);
        if (!retryable || attempt === MAX_RETRIES) {
          break;
        }
        await sleep(RETRY_BASE_MS * 2 ** attempt);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new ServiceUnavailableException(
      '以太坊数据服务暂时不可用，请稍后重试',
    );
  }

  private assertAccountStatus<T>(
    data: RoutescanResponse<T>,
    label: string,
  ): void {
    if (data.status !== '1') {
      throw new ServiceUnavailableException(
        `${label}返回异常：${this.errorMessage(data)}`,
      );
    }
  }

  private errorMessage<T>(data: RoutescanResponse<T>): string {
    if (typeof data.result === 'string' && data.result) {
      return data.result;
    }
    return data.message || '未知错误';
  }

  private buildBill(
    address: string,
    balanceWei: string,
    rawTxs: RoutescanTx[],
    tipHeight: number,
  ): EthAddressBill {
    const sorted = [...rawTxs].sort(
      (a: RoutescanTx, b: RoutescanTx) =>
        Number(b.timeStamp) - Number(a.timeStamp),
    );
    const txs = sorted
      .slice(0, TX_LIMIT)
      .map((tx: RoutescanTx) => this.normalizeTx(tx, address, tipHeight))
      .filter((tx: EthTxItem | null): tx is EthTxItem => tx !== null);

    return {
      chain: 'eth',
      address,
      balanceWei,
      txCount: txs.length,
      failedCount: txs.filter((tx: EthTxItem) => tx.isError).length,
      confirmedTxs: txs,
      monthlySummaries: this.summarizeMonths(txs),
      tipHeight,
      generatedAt: new Date().toISOString(),
      source: 'routescan',
      truncated: rawTxs.length > TX_LIMIT,
      dataSourceName: ETH_CHAIN_CONFIG.dataSourceName,
      dataSourceUrl: ETH_CHAIN_CONFIG.dataSourceUrl ?? '',
    };
  }

  private normalizeTx(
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
      throw new ServiceUnavailableException('以太坊交易时间或区块高度异常');
    }

    const valueWei = this.parseWei(tx.value, 'value');
    const gasUsed = this.parseWei(tx.gasUsed, 'gasUsed');
    const gasPriceWei = this.parseWei(tx.gasPrice, 'gasPrice');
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
      gasLimit: this.parseWei(tx.gas, 'gas').toString(),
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

  private parseWei(value: string, field: string): bigint {
    try {
      return BigInt(value || '0');
    } catch {
      throw new ServiceUnavailableException(
        `以太坊交易字段 ${field} 格式异常`,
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

  private writeCache(address: string, bill: EthAddressBill): void {
    this.cache.delete(address);
    this.cache.set(address, {
      bill,
      expiresAt: Date.now() + CACHE_TTL_MS,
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
