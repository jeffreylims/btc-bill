import { isAxiosError } from 'axios';

import { http } from '@client/src/utils/http';
import type {
  ExplorerAddressSummary,
  ExplorerAddressTxs,
  ExplorerBlock,
  ExplorerBlockList,
  ExplorerFeeSummary,
  ExplorerSearchResult,
  ExplorerTx,
} from '@shared/explorer.interface';

const BASE = '/api/v1/explorer';

interface BackendErrorBody {
  error?: {
    message?: string;
    fieldErrors?: Record<string, string[]>;
  };
}

export async function searchExplorer(q: string): Promise<ExplorerSearchResult> {
  const response = await http.get<ExplorerSearchResult>(`${BASE}/search`, {
    params: { q },
  });
  return response.data;
}

export async function fetchExplorerBlocks(
  cursor?: string,
): Promise<ExplorerBlockList> {
  const response = await http.get<ExplorerBlockList>(`${BASE}/blocks`, {
    params: cursor ? { cursor } : undefined,
  });
  return response.data;
}

export async function fetchExplorerBlock(
  hashOrHeight: string,
  cursor?: string,
  limit?: number,
): Promise<ExplorerBlock> {
  const response = await http.get<ExplorerBlock>(
    `${BASE}/block/${encodeURIComponent(hashOrHeight)}`,
    {
      params: cursor ? { cursor, ...(limit ? { limit } : {}) } : undefined,
    },
  );
  return response.data;
}

export async function fetchExplorerTx(txid: string): Promise<ExplorerTx> {
  const response = await http.get<ExplorerTx>(
    `${BASE}/tx/${encodeURIComponent(txid)}`,
  );
  return response.data;
}

export async function fetchExplorerAddress(
  address: string,
): Promise<ExplorerAddressSummary> {
  const response = await http.get<ExplorerAddressSummary>(
    `${BASE}/address/${encodeURIComponent(address)}`,
  );
  return response.data;
}

export async function fetchExplorerAddressTxs(
  address: string,
  cursor?: string,
  limit = 25,
): Promise<ExplorerAddressTxs> {
  const response = await http.get<ExplorerAddressTxs>(
    `${BASE}/address/${encodeURIComponent(address)}/txs`,
    { params: cursor ? { cursor, limit } : { limit } },
  );
  return response.data;
}

export async function fetchExplorerFees(): Promise<ExplorerFeeSummary> {
  const response = await http.get<ExplorerFeeSummary>(
    `${BASE}/mempool/fees`,
  );
  return response.data;
}

export function getExplorerErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (isAxiosError(error)) {
    const body = error.response?.data as BackendErrorBody | undefined;
    const fieldMessage = body?.error?.fieldErrors
      ? Object.values(body.error.fieldErrors)[0]?.[0]
      : undefined;
    return body?.error?.message ?? fieldMessage ?? fallback;
  }
  return fallback;
}

export type ExplorerErrorKind =
  | 'bad-request'
  | 'not-found'
  | 'upstream'
  | 'network';

/** 按后端状态码把错误分成四类，便于给小白看友好提示 */
export function exploreErrorKind(error: unknown): ExplorerErrorKind {
  if (isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 400) {
      return 'bad-request';
    }
    if (status === 404) {
      return 'not-found';
    }
    if (status === 502 || status === 503 || status === 504) {
      return 'upstream';
    }
    if (!error.response) {
      return 'network';
    }
    return 'upstream';
  }
  return 'network';
}

const FRIENDLY_TEXT: Record<ExplorerErrorKind, string> = {
  'bad-request':
    '输入格式不对，请检查编号、地址或高度是否完整，有没有多打或少打字符。',
  'not-found': '未找到这条记录，请核对编号是否正确。',
  upstream: '公开节点暂时没有返回结果，稍等几秒再试。',
  network: '网络连接不太稳定，请检查网络后再试。',
};

/**
 * 给小白看的错误提示。`entity` 是被查对象的中文称呼，如「交易」「地址」「区块」。
 * 404 单独成句；其余情况按错误类型给通用提示。
 */
export function exploreErrorText(error: unknown, entity = '记录'): string {
  const kind = exploreErrorKind(error);
  if (kind === 'not-found') {
    return `未找到该${entity}，请核对编号是否正确。`;
  }
  return FRIENDLY_TEXT[kind];
}
