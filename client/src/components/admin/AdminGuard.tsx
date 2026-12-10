import { Navigate, Outlet } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { useAdminSession } from '@client/src/hooks/useAdmin';

const AdminBootSkeleton = () => (
  <div className="min-h-screen bg-background">
    <div className="border-b border-border">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between px-5 py-4 md:px-8">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-8 w-24" />
      </div>
    </div>
    <div className="mx-auto max-w-[1200px] space-y-6 px-5 py-8 md:px-8">
      <div className="space-y-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-1/3" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
      <Skeleton className="h-80 w-full" />
    </div>
  </div>
);

const AdminGuard = () => {
  const { data, isLoading, isError, refetch } = useAdminSession();

  if (isLoading) {
    return <AdminBootSkeleton />;
  }

  if (isError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-5">
        <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 text-center shadow-sm">
          <ShieldAlert className="mx-auto size-6 text-status-expense" />
          <h1 className="mt-3 font-display text-lg">暂时无法确认登录状态</h1>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            网络或服务异常，请重试一次。
          </p>
          <Button
            className="mt-5 h-10 rounded-md"
            onClick={() => void refetch()}
          >
            重新检查
          </Button>
        </div>
      </div>
    );
  }

  if (!data) {
    return <Navigate to="/admin/login" replace />;
  }

  return <Outlet />;
};

export default AdminGuard;
