import { AlertTriangle, RefreshCw } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { useUpstreamHealth } from '@client/src/hooks/useAdmin';
import { cn } from '@/lib/utils';
import {
  UPSTREAM_CIRCUIT_LABELS,
  type UpstreamCircuitState,
  type UpstreamHealthItem,
} from '@shared/api.interface';

const CIRCUIT_TONE_CLASS: Record<UpstreamCircuitState, string> = {
  closed: 'text-[color:var(--status-up)] border-[color:var(--status-up)]',
  open: 'text-[color:var(--status-down)] border-[color:var(--status-down)]',
  'half-open':
    'text-[color:var(--status-warn)] border-[color:var(--status-warn)]',
};

function formatRate(rate: number | null): string {
  if (rate === null) {
    return '暂无样本';
  }
  return `${(rate * 100).toFixed(1)}%`;
}

function formatLatency(latencyMs: number | null): string {
  if (latencyMs === null) {
    return '—';
  }
  return `${latencyMs} 毫秒`;
}

const CircuitBadge = ({ state }: { state: UpstreamCircuitState }) => (
  <span
    className={cn(
      'inline-flex shrink-0 items-center gap-1.5 rounded-[2px] border px-2 py-[3px]',
      'text-[11px] font-medium leading-none',
      CIRCUIT_TONE_CLASS[state],
    )}
  >
    <span className="size-1.5 rounded-full bg-current" />
    {UPSTREAM_CIRCUIT_LABELS[state]}
  </span>
);

const UpstreamRow = ({ item }: { item: UpstreamHealthItem }) => (
  <div className="px-5 py-4 md:px-6">
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <p className="break-words text-[13px] font-medium leading-5">
          {item.sourceName}
        </p>
        <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
          {item.chainName}
        </p>
      </div>
      <CircuitBadge state={item.circuitState} />
    </div>

    <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-2">
      <div>
        <dt className="text-[11px] leading-4 text-muted-foreground">
          近 1 小时成功率
        </dt>
        <dd className="tnum mt-0.5 text-[15px] font-medium leading-6">
          {formatRate(item.successRate)}
        </dd>
      </div>
      <div>
        <dt className="text-[11px] leading-4 text-muted-foreground">
          平均耗时
        </dt>
        <dd className="tnum mt-0.5 text-[15px] font-medium leading-6">
          {formatLatency(item.avgLatencyMs)}
        </dd>
      </div>
    </dl>

    <div className="mt-2 space-y-1">
      {item.circuitState === 'open' ? (
        <p className="tnum text-[11px] leading-4 text-muted-foreground">
          剩余 {item.openRemainingSeconds} 秒后自动探测
        </p>
      ) : null}
      {item.faultInjected ? (
        <p className="text-[11px] leading-4 text-muted-foreground">
          演练中：本地已屏蔽该源
        </p>
      ) : null}
    </div>
  </div>
);

const UpstreamHealthSkeleton = () => (
  <section className="sheet">
    <div className="space-y-2 px-5 py-4 md:px-6 md:py-5">
      <Skeleton className="h-3.5 w-24" />
      <Skeleton className="h-3 w-64 max-w-full" />
    </div>
    <div className="divide-y divide-border border-t border-border">
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="px-5 py-4 md:px-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-44 max-w-full" />
              <Skeleton className="h-2.5 w-16" />
            </div>
            <Skeleton className="h-5 w-16 rounded-[2px]" />
          </div>
          <div className="mt-3 flex gap-10">
            <div className="space-y-1.5">
              <Skeleton className="h-2.5 w-20" />
              <Skeleton className="h-4 w-16" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-2.5 w-14" />
              <Skeleton className="h-4 w-16" />
            </div>
          </div>
        </div>
      ))}
    </div>
  </section>
);

const AdminUpstreamHealth = () => {
  const { data, isLoading, isError, isFetching, refetch } =
    useUpstreamHealth();

  if (isLoading) {
    return <UpstreamHealthSkeleton />;
  }

  if (isError || !data) {
    return (
      <section className="sheet">
        <div className="flex flex-col items-center gap-2 px-5 py-10 text-center md:px-6">
          <AlertTriangle className="size-5 text-[color:var(--status-down)]" />
          <h2 className="mt-1 text-[15px] font-medium">上游健康没有加载出来</h2>
          <p className="text-[12px] leading-6 text-muted-foreground">
            可能是网络或服务异常，重试一次。
          </p>
          <Button
            variant="outline"
            className="mt-3 h-9 rounded-[4px] border-border/60 text-[12px]"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            <RefreshCw
              className={cn('size-3.5', isFetching && 'animate-spin')}
            />
            重新加载
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="sheet">
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 md:px-6 md:py-5">
        <div className="space-y-1">
          <h2 className="text-[15px] font-medium tracking-tight">上游健康</h2>
          <p className="max-w-2xl text-[12px] leading-5 text-muted-foreground">
            近 1 小时成功率、平均耗时与熔断状态，30 秒自动刷新
          </p>
        </div>
        <Button
          variant="ghost"
          className="h-8 rounded-[4px] text-[12px] text-muted-foreground"
          onClick={() => void refetch()}
          disabled={isFetching}
          aria-label="刷新上游健康"
        >
          <RefreshCw
            className={cn('size-3.5', isFetching && 'animate-spin')}
          />
          刷新
        </Button>
      </div>

      {data.items.length === 0 ? (
        <div className="border-t border-border px-5 py-10 text-center text-[12px] text-muted-foreground md:px-6">
          暂无上游数据
        </div>
      ) : (
        <div className="divide-y divide-border border-t border-border">
          {data.items.map((item: UpstreamHealthItem) => (
            <UpstreamRow key={item.sourceId} item={item} />
          ))}
        </div>
      )}

      {data.faultInjectEnabled ? (
        <p className="border-t border-border px-5 py-3 text-[11px] leading-5 text-muted-foreground md:px-6">
          当前环境支持本地故障演练，注入的故障只影响本进程，不改变真实上游。
        </p>
      ) : null}
    </section>
  );
};

export default AdminUpstreamHealth;
