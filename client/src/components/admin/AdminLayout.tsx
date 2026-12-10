import { useEffect, useRef } from 'react';
import {
  Link,
  NavLink,
  Outlet,
  useNavigate,
} from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { LogOut, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@client/src/components/ui/button';
import {
  useAdminLogout,
  useAdminSession,
} from '@client/src/hooks/useAdmin';
import {
  ADMIN_SESSION_EXPIRED_EVENT,
  getAdminErrorMessage,
} from '@client/src/api/admin';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { to: '/admin', label: '统计概览', end: true },
  { to: '/admin/records', label: '查询记录', end: false },
];

const AdminLayout = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const redirectingRef = useRef(false);
  const { data: session } = useAdminSession();
  const logoutMutation = useAdminLogout();

  useEffect(() => {
    const handleSessionExpired = () => {
      if (redirectingRef.current) {
        return;
      }
      redirectingRef.current = true;
      queryClient.setQueryData(['admin', 'session'], null);
      toast.error('登录已过期，请重新登录');
      navigate('/admin/login', { replace: true });
    };

    window.addEventListener(
      ADMIN_SESSION_EXPIRED_EVENT,
      handleSessionExpired,
    );
    return () => {
      window.removeEventListener(
        ADMIN_SESSION_EXPIRED_EVENT,
        handleSessionExpired,
      );
    };
  }, [navigate, queryClient]);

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
    <div className="relative min-h-screen bg-background text-foreground">
      <div
        className="paper-grid pointer-events-none fixed inset-0 z-0 opacity-40"
        aria-hidden="true"
      />
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3.5 md:px-8">
          <Link
            to="/"
            aria-label="返回前台首页"
            className="group flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground transition-colors group-hover:bg-primary/90">
              <ShieldCheck className="size-4" strokeWidth={1.75} />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-display text-sm font-semibold tracking-tight">
                BTC 链上账单
              </span>
              <span className="block text-[10px] tracking-[0.14em] text-muted-foreground">
                管理后台
              </span>
            </span>
          </Link>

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
                    'rounded-md border px-3 py-1.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                    isActive
                      ? 'border-primary/20 bg-primary/10 font-medium text-primary'
                      : 'border-transparent text-muted-foreground hover:border-border hover:bg-secondary/60 hover:text-foreground',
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
              className="h-8 rounded-md px-2.5"
              onClick={handleLogout}
              disabled={logoutMutation.isPending}
            >
              <LogOut className="size-3.5" />
              {logoutMutation.isPending ? '退出中' : '退出'}
            </Button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-[1200px] space-y-6 px-5 py-7 md:px-8 md:py-9">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
