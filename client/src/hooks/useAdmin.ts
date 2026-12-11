import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import {
  changeAdminPassword,
  createAdminApiKey,
  exportAdminRecords,
  fetchAdminApiKeys,
  fetchAdminAudit,
  fetchAdminBillShares,
  fetchAdminConfig,
  fetchAdminRecords,
  fetchAdminSession,
  fetchAdminSessions,
  fetchAdminStats,
  getUpstreamHealth,
  loginAdmin,
  logoutAdmin,
  revokeAdminApiKey,
  revokeAdminBillShare,
  revokeAdminSession,
  updateAdminConfig,
  type AdminAuditListParams,
  type AdminRecordListParams,
} from '@client/src/api/admin';
import type {
  AdminChangePasswordRequest,
  AdminConfigKey,
  AdminConfigUpdateRequest,
  AdminCreateApiKeyRequest,
  AdminLoginRequest,
} from '@shared/api.interface';

const ADMIN_SESSION_KEY = ['admin', 'session'] as const;

export function useAdminSession() {
  return useQuery({
    queryKey: ADMIN_SESSION_KEY,
    queryFn: fetchAdminSession,
    retry: false,
    staleTime: 30_000,
  });
}

export function useAdminLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: AdminLoginRequest) => loginAdmin(body),
    retry: false,
    onSuccess: (result) => {
      queryClient.setQueryData(ADMIN_SESSION_KEY, result.session);
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
  });
}

export function useAdminLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logoutAdmin,
    retry: false,
    onSuccess: () => {
      queryClient.setQueryData(ADMIN_SESSION_KEY, null);
      queryClient.removeQueries({ queryKey: ['admin', 'stats'] });
      queryClient.removeQueries({ queryKey: ['admin', 'records'] });
      queryClient.removeQueries({ queryKey: ['admin', 'config'] });
      queryClient.removeQueries({ queryKey: ['admin', 'audit'] });
      queryClient.removeQueries({ queryKey: ['admin', 'sessions'] });
    },
  });
}

export function useAdminChangePassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: AdminChangePasswordRequest) =>
      changeAdminPassword(body),
    retry: false,
    onSuccess: (result) => {
      queryClient.setQueryData(ADMIN_SESSION_KEY, result.session);
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
  });
}

export function useAdminStats() {
  return useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: fetchAdminStats,
    retry: false,
    staleTime: 15_000,
  });
}

export function useUpstreamHealth() {
  return useQuery({
    queryKey: ['admin', 'upstream-health'],
    queryFn: getUpstreamHealth,
    retry: false,
    refetchInterval: 30_000,
    staleTime: 10_000,
  });
}

export function useAdminRecords(params: AdminRecordListParams) {
  return useQuery({
    queryKey: ['admin', 'records', params],
    queryFn: () => fetchAdminRecords(params),
    retry: false,
    placeholderData: keepPreviousData,
  });
}

export function useExportAdminRecords() {
  return useMutation({
    mutationFn: exportAdminRecords,
    retry: false,
  });
}

export function useAdminAudit(params: AdminAuditListParams) {
  return useQuery({
    queryKey: ['admin', 'audit', params],
    queryFn: () => fetchAdminAudit(params),
    retry: false,
    placeholderData: keepPreviousData,
  });
}

export function useAdminConfig() {
  return useQuery({
    queryKey: ['admin', 'config'],
    queryFn: fetchAdminConfig,
    retry: false,
    staleTime: 5_000,
  });
}

export function useUpdateAdminConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { key: AdminConfigKey; body: AdminConfigUpdateRequest }) =>
      updateAdminConfig(input.key, input.body),
    retry: false,
    onSuccess: (snapshot) => {
      queryClient.setQueryData(['admin', 'config'], snapshot);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'audit'] });
    },
  });
}

export function useAdminSessions() {
  return useQuery({
    queryKey: ['admin', 'sessions'],
    queryFn: fetchAdminSessions,
    retry: false,
    staleTime: 10_000,
  });
}

export function useRevokeAdminSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: revokeAdminSession,
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'sessions'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'audit'] });
    },
  });
}

export function useAdminApiKeys() {
  return useQuery({
    queryKey: ['admin', 'api-keys'],
    queryFn: fetchAdminApiKeys,
    retry: false,
    staleTime: 10_000,
  });
}

export function useCreateAdminApiKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: AdminCreateApiKeyRequest) =>
      createAdminApiKey(body),
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'api-keys'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'audit'] });
    },
  });
}

export function useRevokeAdminApiKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: revokeAdminApiKey,
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'api-keys'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'audit'] });
    },
  });
}

export function useAdminBillShares() {
  return useQuery({
    queryKey: ['admin', 'bill-shares'],
    queryFn: fetchAdminBillShares,
    retry: false,
    staleTime: 10_000,
  });
}

export function useRevokeAdminBillShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: revokeAdminBillShare,
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'bill-shares'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'audit'] });
    },
  });
}
