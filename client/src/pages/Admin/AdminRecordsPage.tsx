import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Download } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@client/src/components/ui/button';
import AdminRecordFilters from '@client/src/components/admin/AdminRecordFilters';
import AdminRecordTable from '@client/src/components/admin/AdminRecordTable';
import { getAdminErrorMessage } from '@client/src/api/admin';
import {
  useAdminRecords,
  useExportAdminRecords,
} from '@client/src/hooks/useAdmin';
import type { AdminQueryRecordFilter } from '@shared/api.interface';

const PAGE_SIZE = 20;

const AdminRecordsPage = () => {
  const [filter, setFilter] = useState<AdminQueryRecordFilter>({});
  const [page, setPage] = useState(1);
  const recordsQuery = useAdminRecords({
    ...filter,
    page,
    pageSize: PAGE_SIZE,
  });
  const exportMutation = useExportAdminRecords();

  const handleApply = (nextFilter: AdminQueryRecordFilter) => {
    setFilter(nextFilter);
    setPage(1);
  };

  const handleReset = () => {
    setFilter({});
    setPage(1);
  };

  const handleExport = () => {
    exportMutation.mutate(filter, {
      onSuccess: (result) => {
        saveCsv(result.blob, result.filename);
        toast.success(
          result.truncated
            ? '已导出最近 5000 条记录，超出部分未包含'
            : 'CSV 已导出',
        );
      },
      onError: (error: unknown) => {
        toast.error(
          getAdminErrorMessage(error, '导出失败，请重试'),
        );
      },
    });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-[11px] uppercase tracking-[0.22em] text-primary">
            Admin / Records
          </p>
          <h1 className="font-display text-[32px] font-bold leading-tight tracking-tight">
            查询记录
          </h1>
          <p className="max-w-2xl text-[13px] leading-6 text-muted-foreground">
            按查询时间和地址筛选，导出当前筛选范围的账单汇总
            CSV。
          </p>
        </div>
        <Button
          variant="outline"
          onClick={handleExport}
          disabled={exportMutation.isPending}
        >
          <Download className="size-3.5" />
          {exportMutation.isPending ? '导出中…' : '导出 CSV'}
        </Button>
      </header>

      <AdminRecordFilters
        onApply={handleApply}
        onReset={handleReset}
        isBusy={recordsQuery.isFetching || exportMutation.isPending}
      />

      {recordsQuery.isError ? (
        <div className="rounded-md border border-destructive/25 bg-card p-8 text-center">
          <AlertTriangle className="mx-auto size-5 text-status-expense" />
          <h2 className="mt-3 font-display text-base font-semibold">
            查询记录没有加载出来
          </h2>
          <p className="mt-1 text-[12px] leading-6 text-muted-foreground">
            如果登录已过期，请重新登录后再试。
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Button onClick={() => void recordsQuery.refetch()}>
              重试
            </Button>
            <Button variant="outline" asChild>
              <Link to="/admin/login">重新登录</Link>
            </Button>
          </div>
        </div>
      ) : (
        <AdminRecordTable
          records={recordsQuery.data?.items ?? []}
          total={recordsQuery.data?.total ?? 0}
          page={recordsQuery.data?.page ?? page}
          pageSize={recordsQuery.data?.pageSize ?? PAGE_SIZE}
          loading={recordsQuery.isFetching}
          onPageChange={setPage}
        />
      )}
    </div>
  );
};

function saveCsv(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default AdminRecordsPage;
