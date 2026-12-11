import { useState } from 'react';
import { AlertTriangle, Link2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  Table,
  type TableColumnsType,
} from '@client/src/components/ui/antd-table';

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
  useAdminBillShares,
  useRevokeAdminBillShare,
} from '@client/src/hooks/useAdmin';
import { formatGeneratedAt } from '@client/src/utils/btc';
import {
  BILL_SHARE_STATUS_LABELS,
  type AdminBillShareSummary,
} from '@shared/api.interface';

const SharesTableSkeleton = () => (
  <div className="space-y-2 p-3" aria-label="正在加载分享链接列表">
    {Array.from({ length: 4 }).map((_item, index) => (
      <div
        key={index}
        className="flex items-center gap-4 rounded-[4px] bg-secondary/50 px-3 py-3"
      >
        <Skeleton className="h-3 w-20 shrink-0" />
        <Skeleton className="h-3 w-36 shrink-0" />
        <Skeleton className="h-3 w-20 shrink-0" />
        <Skeleton className="hidden h-3 w-32 shrink-0 sm:block" />
        <Skeleton className="hidden h-8 w-16 shrink-0 sm:block" />
      </div>
    ))}
  </div>
);

const statusClass = (status: AdminBillShareSummary['status']): string =>
  status === 'active'
    ? 'border-primary/40 text-primary'
    : 'border-border text-muted-foreground';

const AdminSharesPage = () => {
  const sharesQuery = useAdminBillShares();
  const revokeMutation = useRevokeAdminBillShare();
  const [target, setTarget] = useState<AdminBillShareSummary | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleConfirmRevoke = () => {
    if (!target) {
      return;
    }
    revokeMutation.mutate(target.id, {
      onSuccess: () => {
        setTarget(null);
        toast.success('这条分享链接已撤销');
      },
      onError: (error: unknown) => {
        setTarget(null);
        setActionError(getAdminErrorMessage(error, '撤销失败，请重试'));
      },
    });
  };

  const columns: TableColumnsType<AdminBillShareSummary> = [
    {
      title: '分享标识',
      dataIndex: 'code',
      width: 120,
      render: (value: string) => (
        <span className="tnum text-[12px] font-medium">#{value}</span>
      ),
    },
    {
      title: '链 / 地址',
      key: 'target',
      width: 220,
      render: (_value: unknown, record: AdminBillShareSummary) => (
        <div className="space-y-0.5">
          <p className="text-[12px] font-medium">{record.chainLabel}</p>
          <p className="tnum break-all text-[11px] text-muted-foreground">
            {record.addressShort}
          </p>
        </div>
      ),
    },
    {
      title: '打开次数',
      key: 'views',
      width: 140,
      render: (_value: unknown, record: AdminBillShareSummary) => (
        <span className="tnum text-[12px]">
          {record.viewCount} / {record.maxViews} 次
        </span>
      ),
    },
    {
      title: '有效期至',
      dataIndex: 'expiresAt',
      width: 180,
      render: (value: string) => (
        <span className="tnum text-[12px] text-muted-foreground">
          {formatGeneratedAt(value)}
        </span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 96,
      render: (value: AdminBillShareSummary['status']) => (
        <span
          className={`rounded-[2px] border px-1.5 py-0.5 text-[11px] ${statusClass(value)}`}
        >
          {BILL_SHARE_STATUS_LABELS[value]}
        </span>
      ),
    },
    {
      title: '生成时间',
      dataIndex: 'createdAt',
      width: 180,
      render: (value: string) => (
        <span className="tnum text-[12px] text-muted-foreground">
          {formatGeneratedAt(value)}
        </span>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (_value: unknown, record: AdminBillShareSummary) =>
        record.status === 'active' ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 rounded-[4px] border-border/60 px-3 text-[12px]"
            aria-label={`撤销分享链接 #${record.code}`}
            onClick={() => {
              setActionError(null);
              setTarget(record);
            }}
          >
            撤销
          </Button>
        ) : (
          <span className="text-[12px] text-muted-foreground">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <p className="eyebrow">只读分享</p>
          <h1 className="font-display text-[30px] font-semibold leading-tight tracking-tight md:text-[32px]">
            分享管理
          </h1>
          <p className="max-w-2xl text-[13px] leading-6 text-muted-foreground">
            前台生成的只读账单链接只保存 token 哈希，这里按脱敏标识列出有效期与打开次数。
            撤销后链接立刻失效，无法恢复，也不会留下明文 token。
          </p>
        </div>
        <p className="tnum text-[12px] text-muted-foreground">
          共 {sharesQuery.data?.total ?? 0} 条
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

      {sharesQuery.isError ? (
        <div className="sheet p-8 text-center">
          <AlertTriangle className="mx-auto size-5 text-status-expense" />
          <h2 className="font-display mt-3 text-base font-semibold">
            分享链接列表没有加载出来
          </h2>
          <p className="mt-1 text-[12px] leading-6 text-muted-foreground">
            可能是网络或服务异常，重试一次。
          </p>
          <Button
            className="mt-4 h-10 rounded-[4px] text-[13px]"
            onClick={() => void sharesQuery.refetch()}
          >
            重试
          </Button>
        </div>
      ) : (
        <div
          className="sheet overflow-hidden"
          aria-busy={sharesQuery.isFetching}
        >
          {sharesQuery.isLoading ? (
            <SharesTableSkeleton />
          ) : (
            <Table<AdminBillShareSummary>
              className="[&_.ant-table-thead_th]:bg-secondary/55! [&_.ant-table-tbody_tr:hover_td]:bg-secondary/40!"
              columns={columns}
              dataSource={sharesQuery.data?.items ?? []}
              rowKey="id"
              loading={false}
              scroll={{ x: 1040 }}
              locale={{
                emptyText: (
                  <div className="flex flex-col items-center gap-2 py-12 text-[12px] text-muted-foreground">
                    <Link2 className="size-4" />
                    还没有生成过分享链接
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
        onOpenChange={(open) => {
          if (!open) {
            setTarget(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>撤销这条分享链接？</DialogTitle>
            <DialogDescription>
              {target
                ? `#${target.code}（${target.chainLabel} ${target.addressShort}）撤销后立刻失效，对方再打开只会看到链接已失效的提示。`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-[4px] text-[13px]"
              onClick={() => setTarget(null)}
            >
              取消
            </Button>
            <Button
              type="button"
              className="h-10 rounded-[4px] text-[13px]"
              disabled={revokeMutation.isPending}
              onClick={handleConfirmRevoke}
            >
              {revokeMutation.isPending ? '撤销中…' : '确认撤销'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminSharesPage;
