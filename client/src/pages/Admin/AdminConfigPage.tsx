import { AlertTriangle } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { useAdminConfig } from '@client/src/hooks/useAdmin';
import { formatGeneratedAt } from '@client/src/utils/btc';

import {
  ChainAvailabilityPanel,
  CopyPanel,
  ThresholdsPanel,
} from './AdminConfigPanels';

const AdminConfigSkeleton = () => (
  <div className="space-y-6">
    <div className="space-y-2">
      <Skeleton className="h-2.5 w-24" />
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-3 w-72 max-w-full" />
      <Skeleton className="h-3 w-56" />
    </div>
    <div className="sheet p-5 md:p-6">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-2 h-3 w-2/3" />
      <div className="rule mt-5 space-y-3 pt-5">
        {Array.from({ length: 5 }).map((_item, index) => (
          <div
            key={index}
            className="flex items-center justify-between gap-3"
          >
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-8 w-28 rounded-[4px]" />
          </div>
        ))}
      </div>
    </div>
    <div className="sheet p-5 md:p-6">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-2 h-3 w-2/3" />
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_item, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-10 w-full rounded-[4px]" />
            <Skeleton className="h-2.5 w-4/5" />
          </div>
        ))}
      </div>
    </div>
    <div className="sheet p-5 md:p-6">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-2 h-3 w-2/3" />
      <div className="mt-5 space-y-5">
        {Array.from({ length: 3 }).map((_item, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-20 w-full rounded-[4px]" />
          </div>
        ))}
      </div>
    </div>
  </div>
);

const AdminConfigPage = () => {
  const { data, isLoading, isError, refetch } = useAdminConfig();

  if (isLoading) {
    return <AdminConfigSkeleton />;
  }

  if (isError || !data) {
    return (
      <div className="sheet mx-auto max-w-md p-8 text-center">
        <AlertTriangle className="mx-auto size-5 text-status-expense" />
        <h1 className="font-display mt-3 text-base font-semibold">
          配置没有加载出来
        </h1>
        <p className="mt-1 text-[12px] leading-6 text-muted-foreground">
          可能是网络或服务异常，重试一次。
        </p>
        <Button
          className="mt-5 h-10 rounded-[4px] text-[13px]"
          onClick={() => void refetch()}
        >
          重新加载
        </Button>
      </div>
    );
  }

  const updatedText = data.updatedAt
    ? `最近修改：${formatGeneratedAt(data.updatedAt)} · ${data.updatedBy || '—'}`
    : '尚未修改';

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <p className="eyebrow">配置中心</p>
        <h1 className="font-display text-[30px] font-semibold leading-tight tracking-tight md:text-[32px]">
          前台运行配置
        </h1>
        <p className="max-w-2xl text-[13px] leading-6 text-muted-foreground">
          链开关、结论阈值与固定文案分别保存，保存后前台下一次查询立即生效。
        </p>
        <p className="tnum text-[11px] text-muted-foreground">
          {updatedText}
        </p>
      </header>

      <ChainAvailabilityPanel initial={data.chains} />
      <ThresholdsPanel initial={data.thresholds} />
      <CopyPanel initial={data.copy} />
    </div>
  );
};

export default AdminConfigPage;
