import { isAxiosError } from 'axios';
import { useQuery } from '@tanstack/react-query';

import { fetchVerdict } from '@client/src/api/verdict';
import type { VerdictChain } from '@client/src/api/verdict';

export function useVerdict(chain: VerdictChain, address: string) {
  return useQuery({
    queryKey: ['address-verdict', chain, address],
    queryFn: () => fetchVerdict(chain, address),
    enabled: address !== '',
    staleTime: 60_000,
    retry: (failureCount: number, error: unknown) => {
      if (failureCount >= 1) {
        return false;
      }
      if (isAxiosError(error)) {
        const status = error.response?.status;
        return status === undefined || status === 429 || status >= 500;
      }
      return false;
    },
    retryDelay: 800,
    refetchOnWindowFocus: false,
  });
}
