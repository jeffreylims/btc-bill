import axios, { isAxiosError } from 'axios';
import { http as axiosForBackend } from '@client/src/utils/http';
import { logger } from '@client/src/utils/logger';

import type {
  AdminApiKeyList,
  AdminBillShareList,
  AdminAuditFilter,
  AdminAuditPage,
  AdminChangePasswordRequest,
  AdminChangePasswordResult,
  AdminConfigSnapshot,
  AdminConfigUpdateRequest,
  AdminCreateApiKeyRequest,
  AdminCreateApiKeyResult,
  AdminLoginRequest,
  AdminLoginResult,
  AdminQueryRecordFilter,
  AdminQueryRecordPage,
  AdminSessionInfo,
  AdminSessionList,
  AdminStats,
  UpstreamHealthSnapshot,
  UpstreamSourceId,
} from '@shared/api.interface';

import { readAdminToken, writeAdminToken } from './token';

interface BackendErrorBody {
  error?: {
    message?: string;
    fieldErrors?: Record<string, string[]>;
  };
}

const ADMIN_API = '/api/admin/v1';

export interface AdminRecordListParams extends AdminQueryRecordFilter {
  page: number;
  pageSize: number;
}

export interface AdminAuditListParams extends AdminAuditFilter {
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
  return typeof url === 'string' && url.includes('/api/admin/');
}

function notifyAdminSessionExpired(): void {
  writeAdminToken(null);
  window.dispatchEvent(new Event(ADMIN_SESSION_EXPIRED_EVENT));
}

axiosForBackend.interceptors.request.use((config) => {
  if (isProtectedAdminRequest(config.url)) {
    const token = readAdminToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
      // 平台预览网关会占用 Authorization，额外带一个专用头做兜底
      config.headers['X-Admin-Token'] = token;
    }
  }
  return config;
});

axiosForBackend.interceptors.response.use(
  (response) => {
    // 403 可能是「初始口令未改」，由 AdminGuard 引导改密，不能当登录过期
    if (
      response.status === 401 &&
      isProtectedAdminRequest(response.config.url)
    ) {
      notifyAdminSessionExpired();
    }
    return response;
  },
  (error: unknown) => {
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      isProtectedAdminRequest(error.config?.url)
    ) {
      notifyAdminSessionExpired();
    }
    return Promise.reject(error);
  },
);

export async function loginAdmin(
  body: AdminLoginRequest,
): Promise<AdminLoginResult> {
  const response = await axiosForBackend.post<AdminLoginResult>(
    `${ADMIN_API}/auth/login`,
    body,
  );
  writeAdminToken(response.data.token);
  return response.data;
}

export async function fetchAdminSession(): Promise<AdminSessionInfo | null> {
  if (!readAdminToken()) {
    return null;
  }
  try {
    const response = await axiosForBackend.get<AdminSessionInfo>(
      `${ADMIN_API}/auth/session`,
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
  try {
    await axiosForBackend.post(`${ADMIN_API}/auth/logout`);
  } finally {
    writeAdminToken(null);
  }
}

export async function changeAdminPassword(
  body: AdminChangePasswordRequest,
): Promise<AdminChangePasswordResult> {
  const response = await axiosForBackend.post<AdminChangePasswordResult>(
    `${ADMIN_API}/auth/password`,
    body,
  );
  writeAdminToken(response.data.token);
  return response.data;
}

export async function fetchAdminApiKeys(): Promise<AdminApiKeyList> {
  const response = await axiosForBackend.get<AdminApiKeyList>(
    `${ADMIN_API}/api-keys`,
  );
  return response.data;
}

export async function createAdminApiKey(
  body: AdminCreateApiKeyRequest,
): Promise<AdminCreateApiKeyResult> {
  const response = await axiosForBackend.post<AdminCreateApiKeyResult>(
    `${ADMIN_API}/api-keys`,
    body,
  );
  return response.data;
}

export async function revokeAdminApiKey(id: string): Promise<void> {
  await axiosForBackend.put(`${ADMIN_API}/api-keys/${id}/revoke`);
}

export async function fetchAdminBillShares(): Promise<AdminBillShareList> {
  const response = await axiosForBackend.get<AdminBillShareList>(
    `${ADMIN_API}/shares`,
  );
  return response.data;
}

export async function revokeAdminBillShare(id: string): Promise<void> {
  await axiosForBackend.put(`${ADMIN_API}/shares/${id}/revoke`);
}

export async function fetchAdminStats(): Promise<AdminStats> {
  const response = await axiosForBackend.get<AdminStats>(
    `${ADMIN_API}/stats`,
  );
  return response.data;
}

export async function fetchAdminRecords(
  params: AdminRecordListParams,
): Promise<AdminQueryRecordPage> {
  const response = await axiosForBackend.get<AdminQueryRecordPage>(
    `${ADMIN_API}/records`,
    { params: toQueryParams(params) },
  );
  return response.data;
}

export async function exportAdminRecords(
  filter: AdminQueryRecordFilter,
): Promise<AdminExportResult> {
  const response = await axiosForBackend.get<Blob>(
    `${ADMIN_API}/records/export`,
    {
      params: toQueryParams(filter),
      responseType: 'blob',
    },
  );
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

export async function fetchAdminAudit(
  params: AdminAuditListParams,
): Promise<AdminAuditPage> {
  const response = await axiosForBackend.get<AdminAuditPage>(
    `${ADMIN_API}/audit`,
    { params: toQueryParams(params) },
  );
  return response.data;
}

export async function fetchAdminConfig(): Promise<AdminConfigSnapshot> {
  const response = await axiosForBackend.get<AdminConfigSnapshot>(
    `${ADMIN_API}/config`,
  );
  return response.data;
}

export async function updateAdminConfig(
  key: string,
  body: AdminConfigUpdateRequest,
): Promise<AdminConfigSnapshot> {
  const response = await axiosForBackend.put<AdminConfigSnapshot>(
    `${ADMIN_API}/config/${key}`,
    body,
  );
  return response.data;
}

export async function fetchAdminSessions(): Promise<AdminSessionList> {
  const response = await axiosForBackend.get<AdminSessionList>(
    `${ADMIN_API}/sessions`,
  );
  return response.data;
}

export async function revokeAdminSession(id: string): Promise<void> {
  await axiosForBackend.put(`${ADMIN_API}/sessions/${id}/revoke`);
}

export async function getUpstreamHealth(): Promise<UpstreamHealthSnapshot> {
  const response = await axiosForBackend.get<UpstreamHealthSnapshot>(
    `${ADMIN_API}/upstream/health`,
  );
  return response.data;
}

/** 本地故障演练开关，仅非生产环境可用 */
export async function setUpstreamFault(
  sourceId: UpstreamSourceId,
  down: boolean,
): Promise<UpstreamHealthSnapshot> {
  const response = await axiosForBackend.post<UpstreamHealthSnapshot>(
    `${ADMIN_API}/upstream/fault`,
    { sourceId, down },
  );
  return response.data;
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
  filter: AdminQueryRecordFilter &
    AdminAuditFilter & {
      page?: number;
      pageSize?: number;
    },
): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  const address = filter.address?.trim();
  if (address) {
    params.address = address;
  }
  const actor = filter.actor?.trim();
  if (actor) {
    params.actor = actor;
  }
  if (filter.action) {
    params.action = filter.action;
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
