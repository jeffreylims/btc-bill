import axios, { isAxiosError } from 'axios';
import { axiosForBackend } from '@lark-apaas/client-toolkit/utils/getAxiosForBackend';
import { logger } from '@lark-apaas/client-toolkit/logger';

import type {
  AdminLoginRequest,
  AdminQueryRecordFilter,
  AdminQueryRecordPage,
  AdminSessionInfo,
  AdminStats,
} from '@shared/api.interface';

interface BackendErrorBody {
  error?: {
    message?: string;
    fieldErrors?: Record<string, string[]>;
  };
}

export interface AdminRecordListParams extends AdminQueryRecordFilter {
  page: number;
  pageSize: number;
}

export interface AdminExportResult {
  blob: Blob;
  filename: string;
  truncated: boolean;
}

export const ADMIN_SESSION_EXPIRED_EVENT =
  'admin:session-expired';

function isProtectedAdminRequest(url?: string): boolean {
  return (
    typeof url === 'string' &&
    (/\/api\/admin\/stats/.test(url) ||
      /\/api\/admin\/records/.test(url))
  );
}

function notifyAdminSessionExpired(): void {
  window.dispatchEvent(new Event(ADMIN_SESSION_EXPIRED_EVENT));
}

axiosForBackend.interceptors.response.use(
  (response) => {
    if (
      (response.status === 401 || response.status === 403) &&
      isProtectedAdminRequest(response.config.url)
    ) {
      notifyAdminSessionExpired();
    }
    return response;
  },
  (error: unknown) => {
    if (
      axios.isAxiosError(error) &&
      error.response &&
      (error.response.status === 401 ||
        error.response.status === 403) &&
      isProtectedAdminRequest(error.config?.url)
    ) {
      notifyAdminSessionExpired();
    }
    return Promise.reject(error);
  },
);

export async function loginAdmin(
  body: AdminLoginRequest,
): Promise<AdminSessionInfo> {
  const response = await axiosForBackend.post<AdminSessionInfo>(
    '/api/admin/auth/login',
    body,
  );
  return response.data;
}

export async function fetchAdminSession(): Promise<AdminSessionInfo | null> {
  try {
    const response = await axiosForBackend.get<AdminSessionInfo>(
      '/api/admin/auth/session',
    );
    if (response.status === 403) {
      return null;
    }
    return response.data;
  } catch (error: unknown) {
    if (
      isAxiosError(error) &&
      (error.response?.status === 401 ||
        error.response?.status === 403)
    ) {
      return null;
    }
    logger.error('读取管理员登录态失败', error);
    throw error;
  }
}

export async function logoutAdmin(): Promise<void> {
  await axiosForBackend.post('/api/admin/auth/logout');
}

export async function fetchAdminStats(): Promise<AdminStats> {
  const response = await axiosForBackend.get<AdminStats>(
    '/api/admin/stats',
  );
  if (response.status === 403) {
    throw new Error('登录已过期，请重新登录');
  }
  return response.data;
}

export async function fetchAdminRecords(
  params: AdminRecordListParams,
): Promise<AdminQueryRecordPage> {
  const response = await axiosForBackend.get<AdminQueryRecordPage>(
    '/api/admin/records',
    { params: toQueryParams(params) },
  );
  if (response.status === 403) {
    throw new Error('登录已过期，请重新登录');
  }
  return response.data;
}

export async function exportAdminRecords(
  filter: AdminQueryRecordFilter,
): Promise<AdminExportResult> {
  const response = await axiosForBackend.get<Blob>(
    '/api/admin/records/export',
    {
      params: toQueryParams(filter),
      responseType: 'blob',
    },
  );
  if (response.status === 403) {
    throw new Error('登录已过期，请重新登录');
  }
  const disposition = String(
    response.headers['content-disposition'] ?? '',
  );
  const filenameMatch = disposition.match(/filename="([^"]+)"/);
  return {
    blob: new Blob([response.data], {
      type: 'text/csv;charset=utf-8',
    }),
    filename:
      filenameMatch?.[1] ??
      `btc-query-records-${new Date().toISOString().slice(0, 10)}.csv`,
    truncated: response.headers['x-export-truncated'] === 'true',
  };
}

export function getAdminErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as BackendErrorBody | undefined;
    const fieldMessage = body?.error?.fieldErrors
      ? Object.values(body.error.fieldErrors)[0]?.[0]
      : undefined;
    return body?.error?.message ?? fieldMessage ?? fallback;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

function toQueryParams(
  filter: AdminQueryRecordFilter & {
    page?: number;
    pageSize?: number;
  },
): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  const address = filter.address?.trim();
  if (address) {
    params.address = address;
  }
  if (filter.from) {
    params.from = filter.from;
  }
  if (filter.to) {
    params.to = filter.to;
  }
  if (filter.success !== undefined) {
    params.success = String(filter.success);
  }
  if (filter.page) {
    params.page = filter.page;
  }
  if (filter.pageSize) {
    params.pageSize = filter.pageSize;
  }
  return params;
}
