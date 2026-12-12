import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import {
  fetchExplorerAddress,
  fetchExplorerAddressTxs,
  fetchExplorerBlock,
  fetchExplorerBlocks,
  fetchExplorerFees,
  fetchExplorerTx,
} from '@client/src/api/explorer';

export const explorerKeys = {
  blocks: (cursor: string) => ['explorer', 'blocks', cursor] as const,
  block: (id: string) => ['explorer', 'block', id] as const,
  tx: (txid: string) => ['explorer', 'tx', txid] as const,
  address: (address: string) => ['explorer', 'address', address] as const,
  addressTxs: (address: string) =>
    ['explorer', 'address-txs', address] as const,
  fees: ['explorer', 'fees'] as const,
};

export const useExplorerBlocks = () =>
  useInfiniteQuery({
    queryKey: explorerKeys.blocks(''),
    queryFn: ({ pageParam }) => fetchExplorerBlocks(pageParam || undefined),
    initialPageParam: '',
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 30_000,
    retry: 1,
  });

export const useExplorerBlock = (id: string) =>
  useInfiniteQuery({
    queryKey: explorerKeys.block(id),
    queryFn: ({ pageParam }) =>
      fetchExplorerBlock(id, pageParam || undefined),
    initialPageParam: '',
    getNextPageParam: (lastPage) => lastPage.txsNextCursor ?? undefined,
    enabled: id.length > 0,
    staleTime: 30_000,
    retry: 1,
  });

export const useExplorerTx = (txid: string) =>
  useQuery({
    queryKey: explorerKeys.tx(txid),
    queryFn: () => fetchExplorerTx(txid),
    enabled: txid.length > 0,
    staleTime: 45_000,
    retry: 1,
  });

export const useExplorerAddress = (address: string) =>
  useQuery({
    queryKey: explorerKeys.address(address),
    queryFn: () => fetchExplorerAddress(address),
    enabled: address.length > 0,
    staleTime: 30_000,
    retry: 1,
  });

export const useExplorerAddressTxs = (address: string) =>
  useInfiniteQuery({
    queryKey: explorerKeys.addressTxs(address),
    queryFn: ({ pageParam }) =>
      fetchExplorerAddressTxs(address, pageParam || undefined),
    initialPageParam: '',
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: address.length > 0,
    staleTime: 15_000,
    retry: 1,
  });

export const useExplorerFees = () =>
  useQuery({
    queryKey: explorerKeys.fees,
    queryFn: fetchExplorerFees,
    staleTime: 45_000,
    retry: 1,
  });
