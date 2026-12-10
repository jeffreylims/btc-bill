import { useQuery } from '@tanstack/react-query';

import { fetchChainBill } from '@client/src/api/btc';

type AccountChain = 'tron' | 'sol';

export const useAccountBill = (chain: AccountChain, address: string) =>
  useQuery({
    queryKey: ['account-bill', chain, address],
    queryFn: () => fetchChainBill(chain, address),
    enabled: Boolean(address),
    retry: false,
    staleTime: 60_000,
  });
