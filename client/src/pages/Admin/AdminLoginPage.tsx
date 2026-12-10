import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { ArrowLeft, LockKeyhole, ShieldCheck } from 'lucide-react';
import { z } from 'zod';

import { Alert, AlertDescription } from '@client/src/components/ui/alert';
import { Button } from '@client/src/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
} from '@client/src/components/ui/card';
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
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-5">
        <Skeleton className="h-[360px] w-full max-w-md" />
      </div>
    );
  }

  if (session) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <div className="relative flex min-h-screen flex-col bg-background px-5 py-6 md:px-8">
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          返回前台查账
        </Link>
        <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Internal
        </span>
      </div>

      <div className="flex flex-1 items-center justify-center py-10">
        <div className="w-full max-w-md">
          <div className="mb-7 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-sm">
              <ShieldCheck className="size-5" strokeWidth={1.75} />
            </div>
            <h1 className="mt-4 font-display text-[30px] font-bold leading-tight tracking-tight">
              管理后台
            </h1>
            <p className="mt-2 text-[12px] leading-6 text-muted-foreground">
              查看地址查询记录与统计，仅管理员可进入。
              <br />
              前台查账页面无需登录。
            </p>
          </div>

          <Card className="rounded-md border-card-border bg-card shadow-sm">
            <CardHeader className="space-y-1 p-6 pb-0">
              <h2 className="font-display text-base font-semibold">
                管理员登录
              </h2>
              <p className="text-[11px] leading-5 text-muted-foreground">
                使用配置好的账号和口令进入
              </p>
            </CardHeader>
            <CardContent className="p-6">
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
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {submitError ? (
                    <Alert variant="destructive">
                      <LockKeyhole />
                      <AlertDescription>{submitError}</AlertDescription>
                    </Alert>
                  ) : null}

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={loginMutation.isPending}
                  >
                    {loginMutation.isPending
                      ? '正在验证…'
                      : '进入后台'}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>

          <p className="mt-5 text-center text-[11px] text-muted-foreground">
            账号或口令遗失时，请联系应用维护者重置。
          </p>
        </div>
      </div>
    </div>
  );
};

export default AdminLoginPage;
