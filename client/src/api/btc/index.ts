import { isAxiosError } from 'axios';
import { axiosForBackend } from '@lark-apaas/client-toolkit/utils/getAxiosForBackend';
import { logger } from '@lark-apaas/client-toolkit/logger';

import type {
  AccountAddressBill,
  BtcAddressBill,
  BtcMempoolSnapshot,
  ChainAddressBill,
  ChainConfigList,
  ChainKey,
  EthAddressBill,
} from '@shared/api.interface';

interface BackendErrorBody {
  error?: {
    message?: string;
    fieldErrors?: Record<string, string[]>;
  };
}

export async function fetchChainConfigs(): Promise<ChainConfigList> {
  try {
    const response = await axiosForBackend.get<ChainConfigList>(
      '/api/chain/config',
    );
    return response.data;
  } catch (error: unknown) {
    logger.error('获取链配置失败', error);
    throw error;
  }
}

export function fetchChainBill(
  chain: 'btc',
  address: string,
  forceRefresh?: boolean,
): Promise<BtcAddressBill>;
export function fetchChainBill(
  chain: 'eth',
  address: string,
  forceRefresh?: boolean,
): Promise<EthAddressBill>;
export function fetchChainBill(
  chain: 'tron' | 'sol',
  address: string,
  forceRefresh?: boolean,
): Promise<AccountAddressBill>;
export function fetchChainBill(
  chain: ChainKey,
  address: string,
  forceRefresh?: boolean,
): Promise<ChainAddressBill>;
export async function fetchChainBill(
  chain: ChainKey,
  address: string,
  forceRefresh = false,
): Promise<ChainAddressBill> {
  try {
    const response = await axiosForBackend.get<ChainAddressBill>(
      `/api/chain/${chain}/address/${encodeURIComponent(address)}${forceRefresh ? '?refresh=1' : ''}`,
    );
    return response.data;
  } catch (error: unknown) {
    logger.error(`获取 ${chain} 账单失败`, error);
    throw error;
  }
}

export async function fetchBtcMempool(
  address: string,
): Promise<BtcMempoolSnapshot> {
  try {
    const response = await axiosForBackend.get<BtcMempoolSnapshot>(
      `/api/btc/address/${encodeURIComponent(address)}/mempool`,
    );
    return response.data;
  } catch (error: unknown) {
    logger.error('获取 BTC 待打包交易失败', error);
    throw error;
  }
}

export function getChainErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    const body = error.response?.data as BackendErrorBody | undefined;
    const fieldMessage = body?.error?.fieldErrors
      ? Object.values(body.error.fieldErrors)[0]?.[0]
      : undefined;
    return body?.error?.message ?? fieldMessage ?? fallback;
  }
  return fallback;
}
