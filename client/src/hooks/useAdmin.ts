import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import {
  exportAdminRecords,
  fetchAdminRecords,
  fetchAdminSession,
  fetchAdminStats,
  loginAdmin,
  logoutAdmin,
  type AdminRecordListParams,
} from '@client/src/api/admin';
import type { AdminLoginRequest } from '@shared/api.interface';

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
    onSuccess: (session) => {
      queryClient.setQueryData(ADMIN_SESSION_KEY, session);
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
