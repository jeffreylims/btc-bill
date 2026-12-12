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
