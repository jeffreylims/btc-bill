import { isAxiosError } from 'axios';
import { axiosForBackend } from '@lark-apaas/client-toolkit/utils/getAxiosForBackend';
import { logger } from '@lark-apaas/client-toolkit/logger';

import type {
  ChainBillView,
  ChainConfigList,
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
      '/api/v1/chain/config',
    );
    return response.data;
  } catch (error: unknown) {
    logger.error('获取链配置失败', error);
    throw error;
  }
}

export async function fetchBillView(
  chain: string,
  address: string,
  forceRefresh = false,
): Promise<ChainBillView> {
  try {
    const response = await axiosForBackend.get<ChainBillView>(
      `/api/v1/chain/${encodeURIComponent(chain)}/address/${encodeURIComponent(address)}${forceRefresh ? '?refresh=1' : ''}`,
    );
    return response.data;
  } catch (error: unknown) {
    logger.error(`获取 ${chain} 账单失败`, error);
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
