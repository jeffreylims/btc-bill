import { useQuery } from '@tanstack/react-query';

import { fetchBillView } from '@client/src/api/btc';

export function useBillView(chain: string, address: string) {
  return useQuery({
    queryKey: ['bill-view', chain, address],
    queryFn: () => fetchBillView(chain, address),
    staleTime: 60_000,
    retry: 1,
    refetchInterval: chain === 'btc' ? 45_000 : false,
  });
}
