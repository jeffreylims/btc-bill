import type { AdminQueryRecord } from '@shared/api.interface';

import { formatShanghaiDateTime } from './query-date';

const HEADERS = [
  '查询时间（北京时间）',
  '地址',
  '是否成功',
  '累计收到（BTC）',
  '累计发出（BTC）',
  '交易笔数',
];

export function buildQueryRecordCsv(records: AdminQueryRecord[]): string {
  const lines = [HEADERS, ...records.map(toRow)];
  return lines.map((line) => line.map(escapeCsvCell).join(',')).join('\r\n');
}

function toRow(record: AdminQueryRecord): string[] {
  return [
    formatShanghaiDateTime(record.queriedAt),
    record.address,
    record.success ? '成功' : '失败',
    record.success
      ? (record.fundedSat / 100_000_000).toFixed(8)
      : '—',
    record.success
      ? (record.spentSat / 100_000_000).toFixed(8)
      : '—',
    record.success ? String(record.txCount) : '—',
  ];
}

function escapeCsvCell(value: string): string {
  const safeValue = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(safeValue)) {
    return `"${safeValue.replace(/"/g, '""')}"`;
  }
  return safeValue;
}
