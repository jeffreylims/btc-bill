import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { ArrowLeft, LockKeyhole } from 'lucide-react';
import { z } from 'zod';

import BrandMark from '@client/src/components/BrandMark';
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

const AdminLoginSkeleton = () => (
  <div className="flex min-h-screen items-center justify-center bg-background px-5 py-10">
    <div className="surface-float w-full max-w-[420px] p-6 md:p-8">
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 rounded-[13px]" />
        <div className="space-y-2">
          <Skeleton className="h-2.5 w-16" />
          <Skeleton className="h-4 w-24" />
        </div>
      </div>
      <Skeleton className="mt-5 h-3 w-full" />
      <Skeleton className="mt-2 h-3 w-3/4" />
      <div className="mt-6 space-y-4 border-t border-border/60 pt-6">
        <Skeleton className="h-11 w-full rounded-[12px]" />
        <Skeleton className="h-11 w-full rounded-[12px]" />
        <Skeleton className="h-11 w-full rounded-[12px]" />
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
    <div className="flex min-h-screen flex-col bg-background">
      <div className="flex flex-1 items-center justify-center px-5 py-10 md:px-8">
        <div className="surface-float rise w-full max-w-[420px] p-6 md:p-8">
          <div className="flex items-center gap-3">
            <BrandMark className="size-10 rounded-[13px]" />
            <div className="min-w-0">
              <p className="eyebrow">管理后台</p>
              <h1 className="font-display mt-1 text-[18px] font-semibold leading-tight tracking-tight">
                管理员登录
              </h1>
            </div>
          </div>

          <p className="mt-5 text-[12px] leading-6 text-muted-foreground">
            这里汇总前台发生的匿名地址查询，方便核对使用情况；只记录地址、查询时间与收付汇总，不涉及查询人身份。
          </p>

          <div className="mt-6 border-t border-border/60 pt-6">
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
                          className="h-11 rounded-[12px] text-[13px]"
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
                          className="h-11 rounded-[12px] text-[13px]"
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
                    className="flex items-start gap-2 rounded-[14px] bg-status-expense-soft px-3 py-2.5 text-[12px] leading-5 text-status-expense"
                  >
                    <LockKeyhole className="mt-0.5 size-3.5 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                ) : null}

                <Button
                  type="submit"
                  className="h-11 w-full rounded-[12px] text-[13px] font-medium"
                  disabled={loginMutation.isPending}
                >
                  {loginMutation.isPending
                    ? '正在验证…'
                    : '进入后台'}
                </Button>
              </form>
            </Form>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4 text-[11px] text-muted-foreground">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              返回前台查账
            </Link>
            <span>口令遗失请联系维护者重置</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminLoginPage;
