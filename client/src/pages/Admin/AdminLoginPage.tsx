import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type SubmitHandler } from 'react-hook-form';
import {
  ArrowLeft,
  Bitcoin,
  LockKeyhole,
  ShieldCheck,
} from 'lucide-react';
import { z } from 'zod';

import { Button } from '@client/src/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Input } from '@client/src/components/ui/input';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getAdminErrorMessage } from '@client/src/api/admin';
import {
  useAdminLogin,
  useAdminSession,
} from '@client/src/hooks/useAdmin';
import type { AdminLoginRequest } from '@shared/api.interface';

const loginSchema = z.object({
  username: z.string().trim().min(1, '请输入管理员账号'),
  password: z.string().min(1, '请输入口令'),
});

type LoginValues = z.infer<typeof loginSchema>;

const ADMIN_POINTS = [
  {
    title: '匿名查询记录',
    description: '只记录地址、查询时间和收付汇总，不记录查询人身份。',
  },
  {
    title: '筛选与导出',
    description: '按时间、地址和查询结果筛选，导出查询记录 CSV。',
  },
] as const;

const AdminLoginSkeleton = () => (
  <div className="relative flex min-h-screen flex-col bg-background px-5 py-5 md:px-8">
    <div className="flex items-center justify-between">
      <Skeleton className="h-8 w-44" />
      <Skeleton className="h-7 w-20" />
    </div>
    <div className="flex flex-1 items-center justify-center py-8">
      <div className="grid w-full max-w-[860px] overflow-hidden rounded-lg border border-border bg-card shadow-md md:grid-cols-[0.85fr_1.15fr]">
        <div className="space-y-4 border-b border-border bg-secondary/40 p-6 md:border-b-0 md:border-r md:p-8">
          <Skeleton className="size-11 rounded-md" />
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
          <Skeleton className="mt-6 h-16 w-full" />
        </div>
        <div className="space-y-4 p-6 md:p-8">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
    </div>
  </div>
);

const AdminLoginPage = () => {
  const navigate = useNavigate();
  const { data: session, isLoading } = useAdminSession();
  const loginMutation = useAdminLogin();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  });

  const onSubmit: SubmitHandler<LoginValues> = (values) => {
    setSubmitError(null);
    const request: AdminLoginRequest = {
      username: values.username,
      password: values.password,
    };
    loginMutation.mutate(request, {
      onSuccess: () => {
        navigate('/admin', { replace: true });
      },
      onError: (error: unknown) => {
        setSubmitError(
          getAdminErrorMessage(
            error,
            '登录失败，请检查账号和口令',
          ),
        );
      },
    });
  };

  if (isLoading) {
    return <AdminLoginSkeleton />;
  }

  if (session) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-background px-5 py-5 md:px-8">
      <div
        className="paper-grid pointer-events-none absolute inset-0 opacity-50"
        aria-hidden="true"
      />

      <header className="relative flex items-center justify-between gap-4">
        <Link
          to="/"
          className="group inline-flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground transition-colors group-hover:bg-primary/90">
            <Bitcoin className="size-4" strokeWidth={1.75} />
          </span>
          <span className="font-display text-sm font-bold tracking-tight">
            BTC 链上账单
          </span>
        </Link>
        <span className="inline-flex h-7 items-center rounded border border-border bg-card px-2.5 text-[11px] text-muted-foreground">
          仅限管理员
        </span>
      </header>

      <main className="relative flex flex-1 items-center justify-center py-8">
        <div className="grid w-full max-w-[860px] overflow-hidden rounded-lg border border-border bg-card shadow-md md:grid-cols-[0.85fr_1.15fr]">
          <aside className="border-b border-border bg-secondary/40 p-6 md:border-b-0 md:border-r md:p-8">
            <div className="flex size-11 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-sm">
              <ShieldCheck className="size-5" strokeWidth={1.75} />
            </div>
            <p className="mt-6 text-[11px] font-medium tracking-[0.14em] text-primary">
              管理后台
            </p>
            <h1 className="mt-2 font-display text-[27px] font-bold leading-tight tracking-tight">
              把每次查询留成记录
            </h1>
            <p className="mt-3 text-[12px] leading-6 text-muted-foreground">
              这里汇总前台发生的匿名地址查询，方便核对使用情况，不涉及查询人身份。
            </p>

            <div className="mt-6 space-y-4 border-t border-dashed border-border pt-5">
              {ADMIN_POINTS.map((point) => (
                <div key={point.title} className="flex gap-3">
                  <span className="mt-1 size-1.5 shrink-0 rounded-full bg-primary" />
                  <div>
                    <p className="text-[12px] font-medium">
                      {point.title}
                    </p>
                    <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                      {point.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </aside>

          <section className="p-6 md:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold">
                  管理员登录
                </h2>
                <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                  使用配置好的账号和口令进入
                </p>
              </div>
              <span className="flex size-8 items-center justify-center rounded-md border border-border bg-background text-muted-foreground">
                <LockKeyhole className="size-3.5" />
              </span>
            </div>

            <div className="mt-6 border-t border-border pt-6">
              <Form {...form}>
                <form
                  noValidate
                  onSubmit={form.handleSubmit(onSubmit)}
                  className="space-y-4"
                >
                  <FormField
                    control={form.control}
                    name="username"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[12px]">
                          管理员账号
                        </FormLabel>
                        <FormControl>
                          <Input
                            autoComplete="username"
                            placeholder="请输入账号"
                            className="h-10 rounded-md"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[12px]">
                          口令
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="password"
                            autoComplete="current-password"
                            placeholder="请输入口令"
                            className="h-10 rounded-md"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {submitError ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-md border border-destructive/25 bg-status-expense-soft px-3 py-2.5 text-[12px] leading-5 text-status-expense"
                    >
                      <LockKeyhole className="mt-0.5 size-3.5 shrink-0" />
                      <span>{submitError}</span>
                    </div>
                  ) : null}

                  <Button
                    type="submit"
                    className="h-10 w-full rounded-md"
                    disabled={loginMutation.isPending}
                  >
                    {loginMutation.isPending
                      ? '正在验证…'
                      : '进入后台'}
                  </Button>
                </form>
              </Form>
            </div>
          </section>
        </div>
      </main>

      <footer className="relative flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          返回前台查账
        </Link>
        <p>账号或口令遗失时，请联系应用维护者重置。</p>
      </footer>
    </div>
  );
};

export default AdminLoginPage;
