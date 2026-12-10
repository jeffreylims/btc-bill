import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@client/src/components/ui/button';
import {
  useAdminLogout,
  useAdminSession,
} from '@client/src/hooks/useAdmin';
import { getAdminErrorMessage } from '@client/src/api/admin';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { to: '/admin', label: '统计概览', end: true },
  { to: '/admin/records', label: '查询记录', end: false },
];

const AdminLayout = () => {
  const navigate = useNavigate();
  const { data: session } = useAdminSession();
  const logoutMutation = useAdminLogout();

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSuccess: () => {
        navigate('/admin/login', { replace: true });
      },
      onError: (error: unknown) => {
        toast.error(
          getAdminErrorMessage(error, '退出登录失败，请重试'),
        );
      },
    });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3.5 md:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <ShieldCheck className="size-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-semibold tracking-tight">
                BTC 链上账单
              </p>
              <p className="text-[10px] tracking-[0.18em] text-muted-foreground">
                管理后台
              </p>
            </div>
          </div>

          <nav
            className="order-3 flex w-full items-center gap-1 sm:order-none sm:w-auto"
            aria-label="后台导航"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-3 py-1.5 text-[13px] transition-colors',
                    isActive
                      ? 'bg-secondary font-medium text-foreground'
                      : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            {session?.username ? (
              <span className="hidden text-[12px] text-muted-foreground sm:inline">
                {session.username}
              </span>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              disabled={logoutMutation.isPending}
            >
              <LogOut className="size-3.5" />
              {logoutMutation.isPending ? '退出中' : '退出'}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] space-y-6 px-5 py-7 md:px-8 md:py-9">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
