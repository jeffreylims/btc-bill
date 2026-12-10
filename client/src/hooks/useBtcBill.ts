import { isAxiosError } from 'axios';
import { useQuery } from '@tanstack/react-query';

import { fetchBtcBill } from '@client/src/api/btc';

export function useBtcBill(address: string) {
  return useQuery({
    queryKey: ['btc-bill', address],
    queryFn: () => fetchBtcBill(address),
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
}
