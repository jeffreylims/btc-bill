import {
  Navigate,
  Outlet,
  useLocation,
} from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { useAdminSession } from '@client/src/hooks/useAdmin';

const AdminBootSkeleton = () => (
  <div className="min-h-screen bg-background">
    <div className="border-b border-border/60">
      <div className="mx-auto flex h-[68px] max-w-[1120px] items-center justify-between px-5 md:px-8">
        <div className="flex items-center gap-2.5">
          <Skeleton className="size-8 rounded-[10px]" />
          <Skeleton className="h-4 w-20" />
        </div>
        <Skeleton className="h-7 w-24 rounded-full" />
      </div>
    </div>
    <div className="mx-auto max-w-[1120px] space-y-6 px-5 py-8 md:px-8">
      <div className="space-y-2">
        <Skeleton className="h-2.5 w-24" />
        <Skeleton className="h-8 w-1/3 min-w-40" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-[152px] w-full rounded-[22px]" />
        <Skeleton className="h-[152px] w-full rounded-[22px]" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(300px,1fr)]">
        <Skeleton className="h-[360px] w-full rounded-[22px]" />
        <Skeleton className="h-[360px] w-full rounded-[22px]" />
      </div>
    </div>
  </div>
);

const AdminGuard = () => {
  const { data, isLoading, isError, refetch } = useAdminSession();
  const location = useLocation();

  if (isLoading) {
    return <AdminBootSkeleton />;
  }

  if (isError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-5">
        <div className="surface-float w-full max-w-[400px] p-7 text-center">
          <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-secondary text-muted-foreground">
            <ShieldAlert className="size-5" strokeWidth={1.6} />
          </span>
          <h1 className="font-display mt-4 text-[17px] font-semibold tracking-tight">
            暂时无法确认登录状态
          </h1>
          <p className="mt-1.5 text-[12px] leading-6 text-muted-foreground">
            网络或服务异常，请重试一次。
          </p>
          <Button
            className="mt-5 h-10 rounded-[12px] text-[13px]"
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

  const isPasswordRoute =
    location.pathname === '/admin/password' ||
    location.pathname.endsWith('/admin/password');

  if (data.mustChangePassword === true && !isPasswordRoute) {
    return <Navigate to="/admin/password" replace />;
  }

  return <Outlet />;
};

export default AdminGuard;
