import { isAxiosError } from 'axios';
import { axiosForBackend } from '@lark-apaas/client-toolkit/utils/getAxiosForBackend';
import { logger } from '@lark-apaas/client-toolkit/logger';

import type { BtcAddressBill } from '@shared/api.interface';

interface BackendErrorBody {
  error?: {
    message?: string;
    fieldErrors?: Record<string, string[]>;
  };
}

export async function fetchBtcBill(address: string): Promise<BtcAddressBill> {
  try {
    const response = await axiosForBackend.get<BtcAddressBill>(
      `/api/btc/address/${encodeURIComponent(address)}`,
    );
    return response.data;
  } catch (error: unknown) {
    logger.error('获取 BTC 账单失败', error);
    throw error;
  }
}

export function getBtcErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    const body = error.response?.data as BackendErrorBody | undefined;
    const fieldMessage = body?.error?.fieldErrors
      ? Object.values(body.error.fieldErrors)[0]?.[0]
      : undefined;
    return body?.error?.message ?? fieldMessage ?? fallback;
  }
  return fallback;
}
