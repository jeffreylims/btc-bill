import { useCallback } from 'react';
import { isAxiosError } from 'axios';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchChainBill } from '@client/src/api/btc';

export function useEthBill(address: string) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['eth-bill', address],
    queryFn: () => fetchChainBill('eth', address),
    enabled: address !== '',
    staleTime: 60_000,
    retry: (failureCount: number, error: unknown) => {
      if (failureCount >= 2) {
        return false;
      }
      if (isAxiosError(error)) {
        const status = error.response?.status;
        return status === undefined || status === 429 || status >= 500;
      }
      return true;
    },
    retryDelay: 800,
    refetchOnWindowFocus: false,
  });

  const refresh = useCallback(
    () =>
      queryClient.fetchQuery({
        queryKey: ['eth-bill', address],
        queryFn: () => fetchChainBill('eth', address, true),
        staleTime: 0,
      }),
    [queryClient, address],
  );

  return { ...query, refresh };
}
