import { AlertTriangle, RefreshCw } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import AdminRecentQueries from '@client/src/components/admin/AdminRecentQueries';
import AdminStatCards from '@client/src/components/admin/AdminStatCards';
import AdminTopAddresses from '@client/src/components/admin/AdminTopAddresses';
import AdminTrendChart from '@client/src/components/admin/AdminTrendChart';
import AdminUpstreamHealth from '@client/src/components/admin/AdminUpstreamHealth';
import { useAdminStats } from '@client/src/hooks/useAdmin';
import { cn } from '@/lib/utils';

const AdminStatsSkeleton = () => (
  <div className="space-y-6">
    <div className="space-y-2">
      <Skeleton className="h-2.5 w-24" />
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-3 w-72 max-w-full" />
    </div>
    <div className="grid gap-4 sm:grid-cols-2">
      <Skeleton className="h-[152px] w-full rounded-[22px]" />
      <Skeleton className="h-[152px] w-full rounded-[22px]" />
    </div>
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(300px,1fr)]">
      <Skeleton className="h-[400px] w-full rounded-[22px]" />
      <Skeleton className="h-[400px] w-full rounded-[22px]" />
    </div>
    <Skeleton className="h-[320px] w-full rounded-[22px]" />
  </div>
);

const AdminStatsPage = () => {
  const { data, isLoading, isError, isFetching, refetch } =
    useAdminStats();

  if (isLoading) {
    return <AdminStatsSkeleton />;
  }

  if (isError || !data) {
    return (
      <div className="surface-card mx-auto max-w-md p-8 text-center">
        <AlertTriangle className="mx-auto size-5 text-status-expense" />
        <h1 className="font-display mt-3 text-base font-semibold">
          统计数据没有加载出来
        </h1>
        <p className="mt-1 text-[12px] leading-6 text-muted-foreground">
          可能是网络或服务异常，重试一次。
        </p>
        <Button
          className="mt-5 h-10 rounded-[12px] text-[13px]"
          onClick={() => void refetch()}
        >
          重新加载
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="eyebrow">后台概览</p>
          <h1 className="font-display text-[30px] font-semibold leading-tight tracking-tight md:text-[32px]">
            查询概览
          </h1>
          <p className="max-w-2xl text-[13px] leading-6 text-muted-foreground">
            只统计接入后台后发生的匿名地址查询，不记录查询人身份。
          </p>
        </div>
        <Button
          variant="outline"
          className="h-10 rounded-[12px] border-border/60 text-[13px]"
          onClick={() => void refetch()}
          disabled={isFetching}
        >
          <RefreshCw
            className={cn('size-3.5', isFetching && 'animate-spin')}
          />
          刷新
        </Button>
      </header>

      <AdminStatCards stats={data} />

      <AdminUpstreamHealth />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(300px,1fr)]">
        <AdminTrendChart
          trend={data.trend}
          rangeDays={data.rangeDays}
        />
        <AdminTopAddresses addresses={data.topAddresses} />
      </div>

      <AdminRecentQueries records={data.recentRecords} />
    </div>
  );
};

export default AdminStatsPage;
