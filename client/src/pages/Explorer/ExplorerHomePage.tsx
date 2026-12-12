import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Search } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { Skeleton } from '@client/src/components/ui/skeleton';
import {
  getExplorerErrorMessage,
  searchExplorer,
} from '@client/src/api/explorer';
import {
  ExplorerErrorState,
  ExplorerShell,
} from '@client/src/components/explorer/ExplorerShell';
import {
  formatBytes,
  formatDateTime,
  formatInt,
  shortHash,
} from '@client/src/components/explorer/explorer-format';
import {
  useExplorerBlocks,
  useExplorerFees,
} from '@client/src/hooks/useExplorer';

const FeeCard = () => {
  const { data, isLoading, isError, refetch } = useExplorerFees();

  if (isLoading) {
    return (
      <div className="sheet grid grid-cols-2 gap-4 p-5 sm:grid-cols-4 md:p-6">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-6 w-20" />
          </div>
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ExplorerErrorState
        message="内存池费率暂时没有拿到，可能是公开节点在限流。"
        onRetry={() => void refetch()}
      />
    );
  }

  const rates = [
    { label: '最快确认', value: data.fastestSatPerVb },
    { label: '半小时内', value: data.halfHourSatPerVb },
    { label: '一小时内', value: data.hourSatPerVb },
    { label: '最低费率', value: data.minimumSatPerVb },
  ];

  return (
    <div className="sheet p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-medium text-foreground">内存池费率</h2>
        <span className="text-[11px] text-muted-foreground">
          内存池 {formatInt(data.mempoolTxCount)} 笔待确认 ·{' '}
          {data.estimated ? '按待确认交易估算' : '节点推荐值'}
        </span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {rates.map((rate) => (
          <div key={rate.label} className="surface-inset p-3">
            <div className="text-[11px] text-muted-foreground">
              {rate.label}
            </div>
            <div className="tnum mt-1 text-[19px] text-foreground">
              {rate.value === null ? '—' : rate.value}
            </div>
            <div className="text-[11px] text-muted-foreground">sat/vB</div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        费率会随时变化，转账前请以钱包里的实时估算为准。
      </p>
    </div>
  );
};

const LatestBlocks = () => {
  const {
    data,
    isLoading,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useExplorerBlocks();

  const blocks = data?.pages.flatMap((page) => page.blocks) ?? [];

  if (isLoading) {
    return (
      <div className="sheet divide-y divide-border" aria-hidden="true">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 p-3.5">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ExplorerErrorState
        message="最新区块暂时没有加载下来，公开节点可能正在限流。"
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="sheet overflow-x-auto">
      <table className="w-full min-w-[620px] border-collapse text-[12px]">
        <thead>
          <tr className="text-left text-[11px] text-muted-foreground">
            <th className="border-b border-border px-3 py-2.5 font-medium">
              高度
            </th>
            <th className="border-b border-border px-3 py-2.5 font-medium">
              区块哈希
            </th>
            <th className="border-b border-border px-3 py-2.5 font-medium">
              出块时间
            </th>
            <th className="border-b border-border px-3 py-2.5 text-right font-medium">
              交易数
            </th>
            <th className="border-b border-border px-3 py-2.5 text-right font-medium">
              大小
            </th>
          </tr>
        </thead>
        <tbody>
          {blocks.map((block) => (
            <tr key={block.hash} className="hover:bg-muted/60">
              <td className="border-b border-border px-3 py-2.5">
                <Link
                  to={`/explorer/block/${block.height}`}
                  className="tnum font-medium text-primary hover:underline"
                >
                  {formatInt(block.height)}
                </Link>
              </td>
              <td className="border-b border-border px-3 py-2.5">
                <Link
                  to={`/explorer/block/${block.hash}`}
                  className="tnum text-foreground hover:text-primary hover:underline"
                >
                  {shortHash(block.hash, 16, 8)}
                </Link>
              </td>
              <td className="tnum whitespace-nowrap border-b border-border px-3 py-2.5 text-muted-foreground">
                {formatDateTime(block.time)}
              </td>
              <td className="tnum border-b border-border px-3 py-2.5 text-right">
                {formatInt(block.txCount)}
              </td>
              <td className="tnum whitespace-nowrap border-b border-border px-3 py-2.5 text-right text-muted-foreground">
                {formatBytes(block.size)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {hasNextPage ? (
        <div className="flex justify-center border-t border-border px-3 py-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => void fetchNextPage()}
            disabled={isFetchingNextPage}
          >
            {isFetchingNextPage ? '加载中…' : '加载更多区块'}
          </Button>
        </div>
      ) : null}
    </div>
  );
};

const ExplorerHomePage = () => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const search = useMutation({ mutationFn: searchExplorer, retry: false });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = query.trim();
    if (!value) {
      return;
    }
    search.mutate(value, {
      onSuccess: (result) => navigate(result.path),
    });
  };

  return (
    <ExplorerShell
      title="BTC 区块浏览器"
      subtitle="查地址、交易号、区块哈希或区块高度，数据直接来自公开节点，不落库。"
    >
      <form onSubmit={handleSubmit} className="sheet p-5 md:p-6">
        <label
          htmlFor="explorer-search"
          className="text-[12px] font-medium text-foreground"
        >
          查点什么
        </label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <Input
            id="explorer-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="地址 / 交易号 / 区块哈希 / 区块高度"
            className="tnum h-10 flex-1 text-[13px]"
            autoComplete="off"
          />
          <Button
            type="submit"
            className="h-10 shrink-0"
            disabled={search.isPending || query.trim().length === 0}
          >
            <Search />
            {search.isPending ? '查询中…' : '查询'}
          </Button>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
          支持 1 / 3 / bc1 开头的 BTC 主网地址、64 位交易号、64 位区块哈希，或纯数字区块高度。
        </p>
        {search.isError ? (
          <p className="mt-3 text-[12px] text-status-expense">
            {getExplorerErrorMessage(
              search.error,
              '这次没查成，请检查输入后再试。',
            )}
          </p>
        ) : null}
      </form>

      <div className="mt-6 space-y-6">
        <FeeCard />

        <section>
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="text-[15px] font-medium text-foreground">
              最新区块
            </h2>
            <span className="text-[11px] text-muted-foreground">
              按高度倒序，可加载更多
            </span>
          </div>
          <LatestBlocks />
        </section>
      </div>
    </ExplorerShell>
  );
};

export default ExplorerHomePage;
