import { FileSearch } from 'lucide-react';
import {
  Table,
  type TableColumnsType,
} from '@lark-apaas/client-toolkit/antd-table';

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

const AdminRecordTable = ({
  records,
  total,
  page,
  pageSize,
  loading,
  onPageChange,
}: AdminRecordTableProps) => (
  <div className="rounded-md border border-card-border bg-card p-1 shadow-sm">
    <Table<AdminQueryRecord>
      columns={columns}
      dataSource={records}
      rowKey="id"
      loading={loading}
      scroll={{ x: 980, y: 520 }}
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
      pagination={{
        current: page,
        pageSize,
        total,
        showSizeChanger: false,
        showTotal: (count: number) => `共 ${count} 条`,
        onChange: onPageChange,
      }}
    />
  </div>
);

export default AdminRecordTable;
