import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { ArrowLeft, LockKeyhole } from 'lucide-react';
import { toast } from 'sonner';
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
  useAdminChangePassword,
  useAdminSession,
} from '@client/src/hooks/useAdmin';
import type { AdminChangePasswordRequest } from '@shared/api.interface';

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, '请输入当前口令'),
    newPassword: z
      .string()
      .min(8, '新口令至少 8 位')
      .max(64, '新口令最多 64 位'),
    confirmPassword: z.string().min(1, '请再次输入新口令'),
  })
  .refine(
    (values) => values.newPassword === values.confirmPassword,
    {
      message: '两次输入的新口令不一致',
      path: ['confirmPassword'],
    },
  );

type PasswordValues = z.infer<typeof passwordSchema>;

const AdminPasswordSkeleton = () => (
  <div className="flex min-h-screen items-center justify-center bg-background px-5 py-10">
    <div className="sheet w-full max-w-[440px] p-6 md:p-8">
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 rounded-[4px]" />
        <div className="space-y-2">
          <Skeleton className="h-2.5 w-16" />
          <Skeleton className="h-4 w-24" />
        </div>
      </div>
      <Skeleton className="mt-5 h-3 w-full" />
      <Skeleton className="mt-2 h-3 w-2/3" />
      <div className="rule mt-6 space-y-4 pt-6">
        <Skeleton className="h-10 w-full rounded-[4px]" />
        <Skeleton className="h-10 w-full rounded-[4px]" />
        <Skeleton className="h-10 w-full rounded-[4px]" />
      </div>
    </div>
  </div>
);

const AdminPasswordPage = () => {
  const navigate = useNavigate();
  const { data: session, isLoading } = useAdminSession();
  const changePasswordMutation = useAdminChangePassword();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const form = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit: SubmitHandler<PasswordValues> = (values) => {
    setSubmitError(null);
    const request: AdminChangePasswordRequest = {
      currentPassword: values.currentPassword,
      newPassword: values.newPassword,
    };
    changePasswordMutation.mutate(request, {
      onSuccess: () => {
        toast.success('口令已更新');
        form.reset();
        navigate('/admin', { replace: true });
      },
      onError: (error: unknown) => {
        setSubmitError(
          getAdminErrorMessage(error, '修改口令失败，请重试'),
        );
      },
    });
  };

  if (isLoading) {
    return <AdminPasswordSkeleton />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <div className="flex flex-1 items-center justify-center px-5 py-10 md:px-8">
        <div className="sheet rise w-full max-w-[440px] p-6 md:p-8">
          <div className="flex items-center gap-3">
            <BrandMark className="size-10 rounded-[4px]" />
            <div className="min-w-0">
              <p className="eyebrow">管理后台</p>
              <h1 className="font-display mt-1 text-[18px] font-semibold leading-tight tracking-tight">
                修改口令
              </h1>
            </div>
          </div>

          <p className="mt-5 text-[12px] leading-[1.75] text-muted-foreground">
            口令用于登录这套后台，只在服务端存哈希。修改后当前会话保持有效，其他会话需重新登录。
          </p>

          {session?.mustChangePassword === true ? (
            <div
              role="status"
              className="surface-inset mt-4 flex items-start gap-2 px-3 py-2.5 text-[12px] leading-5 text-foreground"
            >
              <LockKeyhole className="mt-0.5 size-3.5 shrink-0 text-primary" />
              <span>
                当前使用的是初始口令，请先改成自己的口令，修改完成后才能使用后台其他功能。
              </span>
            </div>
          ) : null}

          <div className="rule mt-6 pt-6">
            <Form {...form}>
              <form
                noValidate
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-4"
              >
                <FormField
                  control={form.control}
                  name="currentPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[11px] text-muted-foreground">
                        当前口令
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          autoComplete="current-password"
                          placeholder="请输入当前口令"
                          className="h-10 text-[13px]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="newPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[11px] text-muted-foreground">
                        新口令
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          autoComplete="new-password"
                          placeholder="8–64 位字符"
                          className="h-10 text-[13px]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[11px] text-muted-foreground">
                        确认新口令
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          autoComplete="new-password"
                          placeholder="再输入一次新口令"
                          className="h-10 text-[13px]"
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
                    className="flex items-start gap-2 rounded-[4px] border border-primary/30 bg-primary/5 px-3 py-2.5 text-[12px] leading-5 text-primary"
                  >
                    <LockKeyhole className="mt-0.5 size-3.5 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                ) : null}

                <Button
                  type="submit"
                  className="h-10 w-full rounded-[4px] text-[13px] font-medium"
                  disabled={changePasswordMutation.isPending}
                >
                  {changePasswordMutation.isPending
                    ? '正在保存…'
                    : '保存新口令'}
                </Button>
              </form>
            </Form>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-[11px] text-muted-foreground">
            <Link
              to={
                session?.mustChangePassword === true
                  ? '/'
                  : '/admin'
              }
              className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              {session?.mustChangePassword === true
                ? '返回前台查账'
                : '返回后台'}
            </Link>
            <span>口令遗失请联系维护者重置</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminPasswordPage;
