import { Link, useParams } from 'react-router-dom';

import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import {
  ExplorerEmptyState,
  ExplorerErrorState,
  ExplorerShell,
} from '@client/src/components/explorer/ExplorerShell';
import { ExplorerTxTable } from '@client/src/components/explorer/ExplorerTxTable';
import {
  formatBtc,
  formatInt,
} from '@client/src/components/explorer/explorer-format';
import { getExplorerErrorMessage } from '@client/src/api/explorer';
import {
  useExplorerAddress,
  useExplorerAddressTxs,
} from '@client/src/hooks/useExplorer';

const AddressSummaryCards = ({ address }: { address: string }) => {
  const { data, isLoading, isError, error, refetch } =
    useExplorerAddress(address);

  if (isLoading) {
    return (
      <div className="sheet grid grid-cols-2 gap-4 p-5 sm:grid-cols-4 md:p-6">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-6 w-24" />
          </div>
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ExplorerErrorState
        message={getExplorerErrorMessage(
          error,
          '地址摘要没有加载下来，可能公开节点在限流，稍后再试。',
        )}
        onRetry={() => void refetch()}
      />
    );
  }

  const cards = [
    { label: '当前余额', value: `${formatBtc(data.balanceSat)} BTC` },
    { label: '累计已收', value: `${formatBtc(data.totalReceivedSat)} BTC` },
    { label: '累计已发', value: `${formatBtc(data.totalSentSat)} BTC` },
    { label: '可见交易数', value: `${formatInt(data.txCount)} 笔` },
  ];

  return (
    <div className="sheet p-5 md:p-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="surface-inset p-3">
            <div className="text-[11px] text-muted-foreground">
              {card.label}
            </div>
            <div className="tnum mt-1 break-words text-[18px] leading-snug text-foreground">
              {card.value}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        {data.disclaimer} 数据来源：{data.source}。
        {data.mempoolTxCount > 0
          ? ` 另有 ${data.mempoolTxCount} 笔还在内存池等待确认。`
          : ''}
      </p>
    </div>
  );
};

const AddressTxList = ({ address }: { address: string }) => {
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useExplorerAddressTxs(address);

  if (isLoading) {
    return (
      <div className="sheet divide-y divide-border" aria-hidden="true">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 p-3.5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <ExplorerErrorState
        message={getExplorerErrorMessage(
          error,
          '这个地址的交易列表没有加载下来，请稍后重试。',
        )}
        onRetry={() => void refetch()}
      />
    );
  }

  const items = data?.pages.flatMap((page) => page.items) ?? [];

  if (items.length === 0) {
    return (
      <ExplorerEmptyState
        title="这个地址暂时没有可见交易"
        description="可能它从没收发过比特币，或公开节点还没收录这笔记录。"
      />
    );
  }

  return (
    <div className="space-y-4">
      <ExplorerTxTable txs={items} />
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] text-muted-foreground">
          已加载 {items.length} 笔
        </span>
        {hasNextPage ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void fetchNextPage()}
            disabled={isFetchingNextPage}
          >
            {isFetchingNextPage ? '加载中…' : '加载更多'}
          </Button>
        ) : (
          <span className="text-[11px] text-muted-foreground">
            没有更早的记录了
          </span>
        )}
      </div>
    </div>
  );
};

const ExplorerAddressPage = () => {
  const { address = '' } = useParams<{ address: string }>();

  return (
    <ExplorerShell
      title="地址详情"
      subtitle={address}
      backTo="/explorer"
    >
      <div className="space-y-6">
        <AddressSummaryCards address={address} />

        <section>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[15px] font-medium text-foreground">
              交易记录
            </h2>
            <span className="text-[11px] text-muted-foreground">
              按时间从新到旧，点交易号看输入输出明细
            </span>
          </div>
          <AddressTxList address={address} />
        </section>

        <p className="text-[11px] leading-relaxed text-muted-foreground">
          想核对余额和累计收付？可以回到
          <Link to={`/bill/${address}`} className="mx-1 text-primary hover:underline">
            账单页
          </Link>
          看一份带结论的对账单。
        </p>
      </div>
    </ExplorerShell>
  );
};

export default ExplorerAddressPage;
