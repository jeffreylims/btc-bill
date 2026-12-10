import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

import {
  Card,
  CardContent,
  CardHeader,
} from '@client/src/components/ui/card';
import {
  formatBtc,
  formatGeneratedAt,
  shortenMiddle,
} from '@client/src/utils/btc';
import type { AdminQueryRecord } from '@shared/api.interface';

import AdminRecordStatus from './AdminRecordStatus';

interface AdminRecentQueriesProps {
  records: AdminQueryRecord[];
}

const AdminRecentQueries = ({ records }: AdminRecentQueriesProps) => (
  <Card className="rounded-md border-card-border bg-card shadow-sm">
    <CardHeader className="flex flex-row items-center justify-between space-y-0 p-5 pb-0">
      <div className="space-y-1">
        <h2 className="font-display text-base font-semibold">
          最近查询
        </h2>
        <p className="text-[11px] leading-5 text-muted-foreground">
          最新 8 次地址查询
        </p>
      </div>
      <Link
        to="/admin/records"
        className="inline-flex items-center gap-1 text-[12px] text-primary underline-offset-4 hover:underline"
      >
        全部记录
        <ArrowRight className="size-3.5" />
      </Link>
    </CardHeader>
    <CardContent className="p-5 pt-3">
      {records.length === 0 ? (
        <p className="py-8 text-center text-[12px] text-muted-foreground">
          还没有查询记录
        </p>
      ) : (
        <ul>
          {records.map((record: AdminQueryRecord) => (
            <li
              key={record.id}
              className="flex flex-col gap-2 border-b border-border/70 py-3 first:pt-0 last:border-0 last:pb-0 sm:flex-row sm:items-center sm:gap-4"
            >
              <span className="tnum shrink-0 text-[11px] text-muted-foreground sm:w-[136px]">
                {formatGeneratedAt(record.queriedAt)}
              </span>
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span className="tnum min-w-0 break-all text-[12px]">
                  {shortenMiddle(record.address, 16, 10)}
                </span>
                <span className="sm:hidden">
                  <AdminRecordStatus success={record.success} />
                </span>
              </div>
              <span className="hidden sm:block">
                <AdminRecordStatus success={record.success} />
              </span>
              <span className="tnum shrink-0 text-[11px] text-muted-foreground sm:w-[190px] sm:text-right">
                {record.success
                  ? `收到 ${formatBtc(record.fundedSat)} · 发出 ${formatBtc(record.spentSat)}`
                  : '未取得账单'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </CardContent>
  </Card>
);

export default AdminRecentQueries;
