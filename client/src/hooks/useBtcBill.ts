import { useCallback, useEffect, useMemo, useRef } from 'react';
import { isAxiosError } from 'axios';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { logger } from '@lark-apaas/client-toolkit/logger';

import { fetchBtcMempool, fetchChainBill } from '@client/src/api/btc';

const PENDING_POLL_INTERVAL_MS = 45_000;

const toTxidKey = (txids: string[]): string =>
  [...txids].sort((a: string, b: string) => a.localeCompare(b)).join('|');

export function useBtcBill(address: string) {
  const queryClient = useQueryClient();
  const lastRequestedKeyRef = useRef<string | null>(null);
  const billQuery = useQuery({
    queryKey: ['btc-bill', address],
    queryFn: () => fetchChainBill('btc', address),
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

  const pendingKey = useMemo(
    () =>
      toTxidKey(
        (billQuery.data?.pendingTxs ?? []).map(
          (tx: { txid: string }) => tx.txid,
        ),
      ),
    [billQuery.data],
  );

  const mempoolQuery = useQuery({
    queryKey: ['btc-mempool', address],
    queryFn: () => fetchBtcMempool(address),
    enabled: address !== '' && billQuery.isSuccess,
    staleTime: 0,
    retry: false,
    refetchInterval: PENDING_POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  const mempoolData = mempoolQuery.data;
  const isBillFetching = billQuery.isFetching;
  const refreshBill = useCallback(
    () =>
      queryClient.fetchQuery({
        queryKey: ['btc-bill', address],
        queryFn: () => fetchChainBill('btc', address, true),
        staleTime: 0,
      }),
    [queryClient, address],
  );

  useEffect(() => {
    if (!mempoolData || isBillFetching) {
      return;
    }
    const nextKey = toTxidKey(mempoolData.pendingTxids);
    if (nextKey === pendingKey) {
      lastRequestedKeyRef.current = nextKey;
      return;
    }
    if (lastRequestedKeyRef.current === nextKey) {
      return;
    }
    lastRequestedKeyRef.current = nextKey;
    refreshBill().catch((error: unknown) => {
      lastRequestedKeyRef.current = null;
      logger.error('强制刷新 BTC 账单失败', error);
    });
  }, [mempoolData, pendingKey, isBillFetching, refreshBill]);

  return billQuery;
}
