import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FileSearch,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  Table,
  type TableColumnsType,
} from '@lark-apaas/client-toolkit/antd-table';

import AdminDatePicker from '@client/src/components/admin/AdminDatePicker';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { Label } from '@client/src/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { useAdminAudit } from '@client/src/hooks/useAdmin';
import { formatGeneratedAt } from '@client/src/utils/btc';
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_ACTION_LABELS,
  isAdminAuditAction,
  type AdminAuditEntry,
  type AdminAuditFilter,
} from '@shared/api.interface';

const PAGE_SIZE = 20;

const columns: TableColumnsType<AdminAuditEntry> = [
  {
    title: '时间',
    dataIndex: 'createdAt',
    width: 150,
    fixed: 'left',
    render: (value: string) => (
      <span className="tnum text-[12px]">
        {formatGeneratedAt(value)}
      </span>
    ),
  },
  {
    title: '动作',
    dataIndex: 'actionLabel',
    width: 120,
    render: (value: string) => (
      <span className="text-[12px] font-medium">{value}</span>
    ),
  },
  {
    title: '账号',
    dataIndex: 'actor',
    width: 140,
    render: (value: string) => (
      <span className="break-all text-[12px]">{value || '—'}</span>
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
    title: '摘要',
    dataIndex: 'summary',
    width: 360,
    render: (value: string) => (
      <span className="break-words text-[12px] leading-5">
        {value || '—'}
      </span>
    ),
  },
];

const AuditTableSkeleton = () => (
  <div className="space-y-2 p-3" aria-label="正在加载审计日志">
    {Array.from({ length: 7 }).map((_item, index) => (
      <div
        key={index}
        className="flex items-center gap-4 rounded-[4px] bg-secondary/50 px-3 py-3"
      >
        <Skeleton className="h-3 w-28 shrink-0" />
        <Skeleton className="h-3 w-16 shrink-0" />
        <Skeleton className="h-3 w-24 shrink-0" />
        <Skeleton className="hidden h-3 w-24 shrink-0 sm:block" />
        <Skeleton className="hidden h-3 min-w-0 flex-1 sm:block" />
      </div>
    ))}
  </div>
);

interface AuditDraft {
  action: string;
  actor: string;
  from: string;
  to: string;
}

const EMPTY_DRAFT: AuditDraft = {
  action: 'all',
  actor: '',
  from: '',
  to: '',
};

const AdminAuditPage = () => {
  const [draft, setDraft] = useState<AuditDraft>(EMPTY_DRAFT);
  const [filter, setFilter] = useState<AdminAuditFilter>({});
  const [page, setPage] = useState(1);
  const [draftError, setDraftError] = useState<string | null>(null);
  const auditQuery = useAdminAudit({
    ...filter,
    page,
    pageSize: PAGE_SIZE,
  });

  const handleChange = (
    key: keyof AuditDraft,
    value: string,
  ) => {
    setDraft((prev: AuditDraft) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (draft.from && draft.to && draft.from > draft.to) {
      setDraftError('开始日期不能晚于结束日期');
      return;
    }
    setDraftError(null);
    const actor = draft.actor.trim();
    setFilter({
      action: isAdminAuditAction(draft.action)
        ? draft.action
        : undefined,
      actor: actor || undefined,
      from: draft.from || undefined,
      to: draft.to || undefined,
    });
    setPage(1);
  };

  const handleReset = () => {
    setDraft(EMPTY_DRAFT);
    setDraftError(null);
    setFilter({});
    setPage(1);
  };

  const total = auditQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = auditQuery.data?.page ?? page;
  const showSkeleton = auditQuery.isLoading;

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <p className="eyebrow">后台审计</p>
        <h1 className="font-display text-[30px] font-semibold leading-tight tracking-tight md:text-[32px]">
          审计日志
        </h1>
        <p className="max-w-2xl text-[13px] leading-6 text-muted-foreground">
          记录登录、导出、配置修改与强制下线等后台动作，账号为触发动作的账号，IP 只保留掩码。
        </p>
      </header>

      <div className="sheet p-5 md:p-6">
        <form
          noValidate
          onSubmit={handleSubmit}
          className="grid gap-4 md:grid-cols-2 xl:grid-cols-[160px_minmax(0,1fr)_160px_160px_auto] xl:items-end"
        >
          <div className="space-y-1.5">
            <Label
              htmlFor="audit-action"
              className="text-[12px] text-muted-foreground"
            >
              动作
            </Label>
            <Select
              value={draft.action}
              onValueChange={(value: string) =>
                handleChange('action', value)
              }
            >
              <SelectTrigger
                id="audit-action"
                aria-label="按动作筛选"
                className="h-10 rounded-[4px] bg-background text-[13px]"
              >
                <SelectValue placeholder="全部动作" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部动作</SelectItem>
                {ADMIN_AUDIT_ACTIONS.map((action) => (
                  <SelectItem key={action} value={action}>
                    {ADMIN_AUDIT_ACTION_LABELS[action]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="audit-actor"
              className="text-[12px] text-muted-foreground"
            >
              账号
            </Label>
            <Input
              id="audit-actor"
              placeholder="输入账号，回车或点查询"
              className="h-10 rounded-[4px] text-[13px]"
              value={draft.actor}
              onChange={(event) =>
                handleChange('actor', event.target.value)
              }
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="audit-from"
              className="text-[12px] text-muted-foreground"
            >
              开始日期
            </Label>
            <AdminDatePicker
              id="audit-from"
              value={draft.from}
              onChange={(value: string) =>
                handleChange('from', value)
              }
              placeholder="不限"
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="audit-to"
              className="text-[12px] text-muted-foreground"
            >
              结束日期
            </Label>
            <AdminDatePicker
              id="audit-to"
              value={draft.to}
              onChange={(value: string) =>
                handleChange('to', value)
              }
              placeholder="不限"
            />
          </div>

          <div className="flex gap-2 md:col-span-2 xl:col-span-1">
            <Button
              type="submit"
              className="h-10 rounded-[4px] text-[13px] font-medium"
              disabled={auditQuery.isFetching}
            >
              <Search className="size-3.5" />
              查询
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-[4px] border-border/60 text-[13px]"
              onClick={handleReset}
              disabled={auditQuery.isFetching}
            >
              <RotateCcw className="size-3.5" />
              重置
            </Button>
          </div>
        </form>

        {draftError ? (
          <p
            role="alert"
            className="mt-3 text-[12px] text-status-expense"
          >
            {draftError}
          </p>
        ) : null}
      </div>

      {auditQuery.isError ? (
        <div className="sheet p-8 text-center">
          <AlertTriangle className="mx-auto size-5 text-status-expense" />
          <h2 className="font-display mt-3 text-base font-semibold">
            审计日志没有加载出来
          </h2>
          <p className="mt-1 text-[12px] leading-6 text-muted-foreground">
            可能是网络或服务异常，重试一次。
          </p>
          <Button
            className="mt-4 h-10 rounded-[4px] text-[13px]"
            onClick={() => void auditQuery.refetch()}
          >
            重试
          </Button>
        </div>
      ) : (
        <div
          className="sheet overflow-hidden"
          aria-busy={auditQuery.isFetching}
        >
          {showSkeleton ? (
            <AuditTableSkeleton />
          ) : (
            <Table<AdminAuditEntry>
              className="[&_.ant-table-thead_th]:bg-secondary/55! [&_.ant-table-tbody_tr:hover_td]:bg-secondary/40!"
              columns={columns}
              dataSource={auditQuery.data?.items ?? []}
              rowKey="id"
              loading={false}
              scroll={{ x: 900, y: 560 }}
              locale={{
                emptyText: (
                  <div className="flex flex-col items-center gap-2 py-12 text-muted-foreground">
                    <FileSearch
                      className="size-5"
                      strokeWidth={1.5}
                    />
                    <p className="text-[12px]">
                      当前筛选范围内还没有审计记录
                    </p>
                  </div>
                ),
              }}
              pagination={false}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-secondary/30 px-4 py-3">
            <p className="tnum text-[11px] text-muted-foreground">
              第 {currentPage} / {totalPages} 页 · 共 {total} 条
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 rounded-[4px] border-border/60 px-3 text-[12px]"
                disabled={auditQuery.isFetching || currentPage <= 1}
                onClick={() => setPage(currentPage - 1)}
                aria-label="上一页"
              >
                <ChevronLeft className="size-3.5" />
                上一页
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 rounded-[4px] border-border/60 px-3 text-[12px]"
                disabled={
                  auditQuery.isFetching || currentPage >= totalPages
                }
                onClick={() => setPage(currentPage + 1)}
                aria-label="下一页"
              >
                下一页
                <ChevronRight className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminAuditPage;
