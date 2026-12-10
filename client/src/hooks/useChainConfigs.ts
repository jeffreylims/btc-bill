import { useQuery } from '@tanstack/react-query';

import { fetchChainConfigs } from '@client/src/api/btc';

export function useChainConfigs() {
  return useQuery({
    queryKey: ['chain-config'],
    queryFn: fetchChainConfigs,
    staleTime: 5 * 60_000,
    retry: 1,
  });
}
