import { createHash } from 'node:crypto';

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
  AccountAddressBill,
  AccountFeePart,
  AccountTxItem,
  BtcDirection,
  BtcFeeBearer,
} from '@shared/api.interface';
import { encodeBase58 } from '@shared/base58';
import {
  checkTronAddress,
  normalizeTronHexAddress,
} from '@shared/tron-address';
import { TRON_CHAIN_CONFIG } from '@server/modules/chain/chain.config';
import { summarizeAccountMonths } from '@server/common/utils/account-summary';

import type {
  TronAccountResponse,
  TronBlockResponse,
  TronTransaction,
  TronTxListResponse,
} from './tron.types';

const CACHE_TTL_MS = 60_000;
const CACHE_LIMIT = 50;
const TX_LIMIT = 50;
const REQUEST_TIMEOUT_MS = 45_000;
const MAX_RETRIES = 2;
const RETRY_BASE_MS = 500;

interface CacheEntry {
  bill: AccountAddressBill;
  expiresAt: number;
}

interface TipCacheEntry {
  value: number;
  expiresAt: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

@Injectable()
export class TronService {
  private readonly logger = new Logger(TronService.name);
  private readonly cache = new Map<string, CacheEntry>();
  private tipCache: TipCacheEntry | null = null;

  constructor(private readonly httpService: HttpService) {}

  async getAddressBill(
    rawAddress: string,
    bypassCache = false,
  ): Promise<AccountAddressBill> {
    const check = checkTronAddress(rawAddress);
    if (check.ok === false) {
      throw new BadRequestException(check.message);
    }
    const address = check.address;
    const cached = this.cache.get(address);
    if (!bypassCache && cached && cached.expiresAt > Date.now()) {
      return cached.bill;
    }

    try {
      const [balanceAtomic, rawTxs, tipHeight] = await Promise.all([
        this.fetchBalance(address),
        this.fetchTransactions(address),
        this.fetchTipHeight(bypassCache),
      ]);
      const bill = this.buildBill(
        address,
        check.hex,
        balanceAtomic,
        rawTxs,
        tipHeight,
      );
      this.writeCache(address, bill);
      return bill;
    } catch (error) {
      this.logger.error(
        `TRON 账单查询失败：${address}`,
        error instanceof Error ? error.stack : String(error),
      );
      if (
        error instanceof BadRequestException ||
        error instanceof ServiceUnavailableException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException(
        'TRON 数据服务暂时不可用，请稍后重试',
      );
    }
  }

  private async fetchBalance(address: string): Promise<string> {
    const data = await this.request<TronAccountResponse>(
      'get',
      `/v1/accounts/${encodeURIComponent(address)}`,
    );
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
    const data = await this.request<TronTxListResponse>(
      'get',
      `/v1/accounts/${encodeURIComponent(address)}/transactions`,
      { limit: TX_LIMIT, only_confirmed: 'true' },
    );
    this.assertResponse(data, 'TRON 交易列表');
    if (!Array.isArray(data.data)) {
      throw new ServiceUnavailableException('TRON 交易列表返回格式异常');
    }
    return data.data;
  }

  private async fetchTipHeight(bypassCache: boolean): Promise<number> {
    if (
      !bypassCache &&
      this.tipCache &&
      this.tipCache.expiresAt > Date.now()
    ) {
      return this.tipCache.value;
    }
    const data = await this.request<TronBlockResponse>(
      'post',
      '/wallet/getnowblock',
    );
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

  private async request<T>(
    method: 'get' | 'post',
    path: string,
    params?: Record<string, string | number>,
  ): Promise<T> {
    const baseUrl = TRON_CHAIN_CONFIG.dataSourceUrl;
    if (!baseUrl) {
      throw new ServiceUnavailableException('TRON 数据源未配置');
    }
    const url = `${baseUrl.replace(/\/$/, '')}${path}`;
    let lastError: unknown;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
      try {
        const response =
          method === 'get'
            ? await firstValueFrom(
                this.httpService.get<T>(url, {
                  params,
                  timeout: REQUEST_TIMEOUT_MS,
                }),
              )
            : await firstValueFrom(
                this.httpService.post<T>(url, {}, {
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
      'TRON 数据服务暂时不可用，请稍后重试',
    );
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
