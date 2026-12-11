import { useEffect, useRef } from 'react';
import {
  Link,
  NavLink,
  Outlet,
  useNavigate,
} from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { toast } from 'sonner';

import BrandMark from '@client/src/components/BrandMark';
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
  { to: '/admin/config', label: '配置中心', end: false },
  { to: '/admin/audit', label: '审计日志', end: false },
  { to: '/admin/sessions', label: '会话管理', end: false },
  { to: '/admin/api-keys', label: 'API key', end: false },
  { to: '/admin/shares', label: '分享管理', end: false },
  { to: '/admin/password', label: '修改口令', end: false },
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
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-3 px-5 md:h-[68px] md:flex-row md:items-center md:gap-6 md:px-8">
          <div className="flex h-[68px] w-full items-center gap-3 md:contents">
            <Link
              to="/"
              aria-label="返回前台首页"
              className="flex min-w-0 items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/15"
            >
              <BrandMark className="size-8 rounded-[10px]" />
              <span className="min-w-0 truncate font-display text-[15px] font-semibold tracking-tight">
                管理后台
              </span>
            </Link>

            <div className="ml-auto flex items-center gap-2 md:order-3 md:ml-0">
              {session?.username ? (
                <span className="hidden max-w-[140px] truncate text-[12px] text-muted-foreground sm:inline">
                  {session.username}
                </span>
              ) : null}
              <Button
                variant="ghost"
                size="sm"
                className="h-8 rounded-full px-3 text-[12px] text-muted-foreground hover:text-foreground"
                onClick={handleLogout}
                disabled={logoutMutation.isPending}
              >
                <LogOut className="size-3.5" />
                {logoutMutation.isPending ? '退出中' : '退出登录'}
              </Button>
            </div>
          </div>

          <nav
            className="order-3 -mx-1 flex w-full items-center gap-1.5 overflow-x-auto pb-3 md:order-2 md:mx-0 md:ml-auto md:w-auto md:overflow-visible md:pb-0"
            aria-label="后台导航"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/15',
                    isActive
                      ? 'bg-primary font-medium text-primary-foreground shadow-[0_1px_2px_0_hsl(170_24%_10%/0.08)]'
                      : 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1120px] px-5 py-7 md:px-8 md:py-9">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
