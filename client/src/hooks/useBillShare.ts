import { useMutation, useQuery } from '@tanstack/react-query';

import { createBillShare, fetchSharedBill } from '@client/src/api/share';

export function useCreateBillShare() {
  return useMutation({
    mutationFn: createBillShare,
    retry: false,
  });
}

export function useSharedBill(token: string) {
  return useQuery({
    queryKey: ['bill-share', token],
    queryFn: () => fetchSharedBill(token),
    enabled: token.length > 0,
    // 每次打开都是一次计数：不自动重取、切回前台也不再消耗次数
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
    retry: false,
  });
}
