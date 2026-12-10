import { AlertTriangle } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import AdminRecentQueries from '@client/src/components/admin/AdminRecentQueries';
import AdminStatCards from '@client/src/components/admin/AdminStatCards';
import AdminTopAddresses from '@client/src/components/admin/AdminTopAddresses';
import AdminTrendChart from '@client/src/components/admin/AdminTrendChart';
import { useAdminStats } from '@client/src/hooks/useAdmin';

const AdminStatsSkeleton = () => (
  <div className="space-y-6">
    <div className="space-y-2">
      <Skeleton className="h-3 w-28" />
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-80 max-w-full" />
    </div>
    <div className="grid gap-4 sm:grid-cols-2">
      <Skeleton className="h-[128px] w-full" />
      <Skeleton className="h-[128px] w-full" />
    </div>
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(300px,1fr)]">
      <Skeleton className="h-[390px] w-full" />
      <Skeleton className="h-[390px] w-full" />
    </div>
    <Skeleton className="h-[320px] w-full" />
  </div>
);

const AdminStatsPage = () => {
  const { data, isLoading, isError, refetch } = useAdminStats();

  if (isLoading) {
    return <AdminStatsSkeleton />;
  }

  if (isError || !data) {
    return (
      <div className="rounded-lg border border-destructive/25 bg-card p-6 text-center shadow-sm">
        <AlertTriangle className="mx-auto size-5 text-status-expense" />
        <h1 className="mt-3 font-display text-base font-semibold">
          统计数据没有加载出来
        </h1>
        <p className="mt-1 text-[12px] leading-6 text-muted-foreground">
          可能是网络或服务异常，重试一次。
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Button
            className="h-10 rounded-md"
            onClick={() => void refetch()}
          >
            重新加载
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <p className="text-[11px] font-medium tracking-[0.14em] text-primary">
          后台概览
        </p>
        <h1 className="font-display text-[32px] font-bold leading-tight tracking-tight">
          查询概览
        </h1>
        <p className="max-w-2xl text-[13px] leading-6 text-muted-foreground">
          只统计接入后台后发生的匿名地址查询，不记录查询人身份。
        </p>
      </header>

      <AdminStatCards stats={data} />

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
