import {
  ChevronLeft,
  ChevronRight,
  FileSearch,
} from 'lucide-react';
import {
  Table,
  type TableColumnsType,
} from '@lark-apaas/client-toolkit/antd-table';

import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import {
  formatBtc,
  formatGeneratedAt,
} from '@client/src/utils/btc';
import type { AdminQueryRecord } from '@shared/api.interface';

import AdminRecordStatus from './AdminRecordStatus';

interface AdminRecordTableProps {
  records: AdminQueryRecord[];
  total: number;
  page: number;
  pageSize: number;
  loading: boolean;
  onPageChange: (page: number) => void;
}

const columns: TableColumnsType<AdminQueryRecord> = [
  {
    title: '查询时间',
    dataIndex: 'queriedAt',
    width: 150,
    fixed: 'left',
    render: (value: string) => (
      <span className="tnum text-[12px]">
        {formatGeneratedAt(value)}
      </span>
    ),
  },
  {
    title: '地址',
    dataIndex: 'address',
    width: 330,
    render: (value: string) => (
      <span className="tnum break-all text-[12px] leading-5">
        {value}
      </span>
    ),
  },
  {
    title: 'IP',
    dataIndex: 'ipMasked',
    width: 128,
    render: (value: string) => (
      <span className="tnum text-[12px] text-muted-foreground">
        {value || '—'}
      </span>
    ),
  },
  {
    title: '结果',
    dataIndex: 'success',
    width: 88,
    render: (value: boolean) => (
      <AdminRecordStatus success={value} />
    ),
  },
  {
    title: '交易笔数',
    dataIndex: 'txCount',
    width: 96,
    align: 'right',
    render: (value: number, record: AdminQueryRecord) => (
      <span className="tnum text-[12px]">
        {record.success ? value.toLocaleString('zh-CN') : '—'}
      </span>
    ),
  },
  {
    title: '累计收到 (BTC)',
    dataIndex: 'fundedSat',
    width: 156,
    align: 'right',
    render: (value: number, record: AdminQueryRecord) => (
      <span className="tnum text-[12px] text-status-income">
        {record.success ? formatBtc(value) : '—'}
      </span>
    ),
  },
  {
    title: '累计发出 (BTC)',
    dataIndex: 'spentSat',
    width: 156,
    align: 'right',
    render: (value: number, record: AdminQueryRecord) => (
      <span className="tnum text-[12px] text-status-expense">
        {record.success ? formatBtc(value) : '—'}
      </span>
    ),
  },
];

const AdminRecordTableSkeleton = () => (
  <div
    className="space-y-2 p-3"
    aria-label="正在加载查询记录"
  >
    {Array.from({ length: 7 }).map((_item, index) => (
      <div
        key={index}
        className="flex items-center gap-4 rounded-[14px] bg-secondary/50 px-3 py-3"
      >
        <Skeleton className="h-3 w-24 shrink-0" />
        <Skeleton className="h-3 min-w-0 flex-1" />
        <Skeleton className="h-5 w-14 shrink-0 rounded" />
        <Skeleton className="hidden h-3 w-16 shrink-0 sm:block" />
        <Skeleton className="hidden h-3 w-20 shrink-0 sm:block" />
        <Skeleton className="hidden h-3 w-20 shrink-0 sm:block" />
      </div>
    ))}
  </div>
);

const AdminRecordTable = ({
  records,
  total,
  page,
  pageSize,
  loading,
  onPageChange,
}: AdminRecordTableProps) => {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pageStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const pageEnd = Math.min(page * pageSize, total);
  const showSkeleton = loading && records.length === 0;

  return (
    <div
      className="surface-card overflow-hidden"
      aria-busy={loading}
    >
      <div className="h-0.5 bg-secondary" aria-hidden="true">
        <div
          className={
            loading
              ? 'h-full w-2/3 animate-pulse bg-primary'
              : 'h-full w-0'
          }
        />
      </div>

      {showSkeleton ? (
        <AdminRecordTableSkeleton />
      ) : (
        <Table<AdminQueryRecord>
          className="[&_.ant-table-thead_th]:bg-secondary/55! [&_.ant-table-tbody_tr:hover_td]:bg-secondary/40!"
          columns={columns}
          dataSource={records}
          rowKey="id"
          loading={false}
          scroll={{ x: 1108, y: 520 }}
          locale={{
            emptyText: (
              <div className="flex flex-col items-center gap-2 py-12 text-muted-foreground">
                <FileSearch className="size-5" strokeWidth={1.5} />
                <p className="text-[12px]">
                  当前筛选范围内还没有查询记录
                </p>
              </div>
            ),
          }}
          pagination={false}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 bg-secondary/30 px-4 py-3">
        <p className="tnum text-[11px] text-muted-foreground">
          共 {total} 条 · {pageStart}–{pageEnd}
        </p>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 rounded-full border-border/60 px-3 text-[12px]"
            disabled={loading || page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="上一页"
          >
            <ChevronLeft className="size-3.5" />
            上一页
          </Button>
          <span className="tnum min-w-20 text-center text-[11px] text-muted-foreground">
            第 {page} / {totalPages} 页
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 rounded-full border-border/60 px-3 text-[12px]"
            disabled={loading || page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label="下一页"
          >
            下一页
            <ChevronRight className="size-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default AdminRecordTable;
