import { isAxiosError } from 'axios';
import { http as axiosForBackend } from '@client/src/utils/http';
import { logger } from '@client/src/utils/logger';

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

export interface BillPdfDownload {
  blob: Blob;
  fileName: string;
  truncated: boolean;
}

const BILL_PDF_FALLBACK = 'PDF 生成失败，请稍后重试';

const readBlobErrorMessage = async (
  data: unknown,
  fallback: string,
): Promise<string> => {
  if (!(data instanceof Blob)) {
    return fallback;
  }
  try {
    const parsed = JSON.parse(await data.text()) as BackendErrorBody;
    return parsed.error?.message ?? fallback;
  } catch {
    return fallback;
  }
};

export async function downloadBillPdf(
  chain: string,
  address: string,
): Promise<BillPdfDownload> {
  try {
    const response = await axiosForBackend.get<Blob>(
      `/api/v1/chain/${encodeURIComponent(chain)}/address/${encodeURIComponent(address)}/bill.pdf`,
      { responseType: 'blob' },
    );
    const disposition = String(response.headers['content-disposition'] ?? '');
    const fileName = disposition.match(/filename="?([^";]+)"?/)?.[1];
    return {
      blob: response.data,
      fileName: fileName ?? `bill-${chain}.pdf`,
      truncated: response.headers['x-bill-pdf-truncated'] === 'true',
    };
  } catch (error: unknown) {
    logger.error(`生成 ${chain} 账单 PDF 失败`, error);
    if (isAxiosError(error)) {
      throw new Error(
        await readBlobErrorMessage(error.response?.data, BILL_PDF_FALLBACK),
      );
    }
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
