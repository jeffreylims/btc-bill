import { useState } from 'react';
import { AlertTriangle, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import {
  Table,
  type TableColumnsType,
} from '@lark-apaas/client-toolkit/antd-table';

import { Button } from '@client/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getAdminErrorMessage } from '@client/src/api/admin';
import {
  useAdminSessions,
  useRevokeAdminSession,
} from '@client/src/hooks/useAdmin';
import { formatGeneratedAt } from '@client/src/utils/btc';
import type { AdminSessionSummary } from '@shared/api.interface';

const SessionsTableSkeleton = () => (
  <div className="space-y-2 p-3" aria-label="正在加载会话列表">
    {Array.from({ length: 5 }).map((_item, index) => (
      <div
        key={index}
        className="flex items-center gap-4 rounded-[4px] bg-secondary/50 px-3 py-3"
      >
        <Skeleton className="h-3 w-24 shrink-0" />
        <Skeleton className="h-3 w-28 shrink-0" />
        <Skeleton className="h-3 w-28 shrink-0" />
        <Skeleton className="hidden h-3 w-24 shrink-0 sm:block" />
        <Skeleton className="hidden h-8 w-20 shrink-0 sm:block" />
      </div>
    ))}
  </div>
);

const AdminSessionsPage = () => {
  const sessionsQuery = useAdminSessions();
  const revokeMutation = useRevokeAdminSession();
  const [target, setTarget] = useState<AdminSessionSummary | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const columns: TableColumnsType<AdminSessionSummary> = [
    {
      title: '账号',
      dataIndex: 'username',
      width: 150,
      fixed: 'left',
      render: (value: string) => (
        <span className="break-all text-[12px] font-medium">
          {value || '—'}
        </span>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      width: 160,
      render: (value: string) => (
        <span className="tnum text-[12px]">
          {formatGeneratedAt(value)}
        </span>
      ),
    },
    {
      title: '最后活动',
      dataIndex: 'lastSeenAt',
      width: 160,
      render: (value: string) => (
        <span className="tnum text-[12px]">
          {formatGeneratedAt(value)}
        </span>
      ),
    },
    {
      title: 'IP 掩码',
      dataIndex: 'ipMasked',
      width: 128,
      render: (value: string) => (
        <span className="tnum text-[12px] text-muted-foreground">
          {value || '—'}
        </span>
      ),
    },
    {
      title: '当前会话',
      dataIndex: 'isCurrent',
      width: 104,
      render: (value: boolean) =>
        value ? (
          <span className="rounded-[2px] border border-primary/40 px-1.5 py-0.5 text-[11px] text-primary">
            当前会话
          </span>
        ) : (
          <span className="text-[12px] text-muted-foreground">—</span>
        ),
    },
    {
      title: '操作',
      key: 'action',
      width: 128,
      render: (_value: unknown, record: AdminSessionSummary) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 rounded-[4px] border-border/60 px-3 text-[12px]"
          aria-label={`强制下线会话 ${record.username || record.id}`}
          onClick={() => {
            setActionError(null);
            setTarget(record);
          }}
        >
          <LogOut className="size-3.5" />
          强制下线
        </Button>
      ),
    },
  ];

  const handleConfirmRevoke = () => {
    if (!target) {
      return;
    }
    revokeMutation.mutate(target.id, {
      onSuccess: () => {
        setTarget(null);
        toast.success('该会话已下线');
      },
      onError: (error: unknown) => {
        setTarget(null);
        setActionError(
          getAdminErrorMessage(error, '强制下线失败，请重试'),
        );
      },
    });
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <p className="eyebrow">后台会话</p>
        <h1 className="font-display text-[30px] font-semibold leading-tight tracking-tight md:text-[32px]">
          会话管理
        </h1>
        <p className="max-w-2xl text-[13px] leading-6 text-muted-foreground">
          当前所有有效的管理员登录会话，会话过期后自动消失；强制下线后该会话需要重新登录。
        </p>
      </header>

      {actionError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[4px] border border-primary/30 bg-primary/5 px-3 py-2.5 text-[12px] leading-5 text-primary"
        >
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
          <span>{actionError}</span>
        </div>
      ) : null}

      {sessionsQuery.isError ? (
        <div className="sheet p-8 text-center">
          <AlertTriangle className="mx-auto size-5 text-status-expense" />
          <h2 className="font-display mt-3 text-base font-semibold">
            会话列表没有加载出来
          </h2>
          <p className="mt-1 text-[12px] leading-6 text-muted-foreground">
            可能是网络或服务异常，重试一次。
          </p>
          <Button
            className="mt-4 h-10 rounded-[4px] text-[13px]"
            onClick={() => void sessionsQuery.refetch()}
          >
            重试
          </Button>
        </div>
      ) : (
        <div
          className="sheet overflow-hidden"
          aria-busy={sessionsQuery.isFetching}
        >
          {sessionsQuery.isLoading ? (
            <SessionsTableSkeleton />
          ) : (
            <Table<AdminSessionSummary>
              className="[&_.ant-table-thead_th]:bg-secondary/55! [&_.ant-table-tbody_tr:hover_td]:bg-secondary/40!"
              columns={columns}
              dataSource={sessionsQuery.data?.items ?? []}
              rowKey="id"
              loading={false}
              scroll={{ x: 860 }}
              locale={{
                emptyText: (
                  <div className="py-12 text-[12px] text-muted-foreground">
                    当前没有有效会话
                  </div>
                ),
              }}
              pagination={false}
            />
          )}
        </div>
      )}

      <Dialog
        open={target !== null}
        onOpenChange={(open: boolean) => {
          if (!open) {
            setTarget(null);
          }
        }}
      >
        <DialogContent className="max-w-[400px] rounded-[6px]">
          <DialogHeader>
            <DialogTitle className="font-display text-[17px] font-semibold tracking-tight">
              强制下线这个会话？
            </DialogTitle>
            <DialogDescription className="text-[12px] leading-6 text-muted-foreground">
              {target
                ? `会话 ${target.username || '—'}（创建于 ${formatGeneratedAt(target.createdAt)}）会立即失效，需要重新登录${target.isCurrent ? '；这是你当前的会话，下线后会被带回登录页' : ''}。`
                : '该会话会立即失效，需要重新登录。'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-[4px] border-border/60 text-[13px]"
              onClick={() => setTarget(null)}
              disabled={revokeMutation.isPending}
            >
              取消
            </Button>
            <Button
              type="button"
              className="h-9 rounded-[4px] text-[13px] font-medium"
              onClick={handleConfirmRevoke}
              disabled={revokeMutation.isPending}
            >
              {revokeMutation.isPending ? '正在下线…' : '确认下线'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminSessionsPage;
