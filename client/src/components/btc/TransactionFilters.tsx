import type { BtcDirection } from '@shared/api.interface';
import { RotateCcw } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import { formatMonthLabel } from '@client/src/utils/btc';

export type DirectionFilter = BtcDirection | 'all';
export type TxSortKey =
  | 'time-desc'
  | 'time-asc'
  | 'amount-desc'
  | 'amount-asc';

interface TransactionFiltersProps {
  direction: DirectionFilter;
  month: string;
  sort: TxSortKey;
  months: string[];
  shownCount: number;
  totalCount: number;
  isDirty: boolean;
  onDirectionChange: (value: DirectionFilter) => void;
  onMonthChange: (value: string) => void;
  onSortChange: (value: TxSortKey) => void;
  onReset: () => void;
}

const DIRECTION_OPTIONS: { value: DirectionFilter; label: string }[] = [
  { value: 'all', label: '全部方向' },
  { value: 'in', label: '收入' },
  { value: 'out', label: '支出' },
  { value: 'self', label: '自转' },
];

const SORT_OPTIONS: { value: TxSortKey; label: string }[] = [
  { value: 'time-desc', label: '时间从新到旧' },
  { value: 'time-asc', label: '时间从旧到新' },
  { value: 'amount-desc', label: '金额从大到小' },
  { value: 'amount-asc', label: '金额从小到大' },
];

const TransactionFilters = ({
  direction,
  month,
  sort,
  months,
  shownCount,
  totalCount,
  isDirty,
  onDirectionChange,
  onMonthChange,
  onSortChange,
  onReset,
}: TransactionFiltersProps) => (
  <div className="border-b border-border/60 bg-secondary/30 px-5 py-4">
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="space-y-1.5">
        <span className="block text-[11px] font-medium text-muted-foreground">
          方向
        </span>
        <Select
          value={direction}
          onValueChange={(value: string) =>
            onDirectionChange(value as DirectionFilter)
          }
        >
          <SelectTrigger className="h-9 w-full rounded-full bg-card text-[12px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DIRECTION_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </label>

      <label className="space-y-1.5">
        <span className="block text-[11px] font-medium text-muted-foreground">
          月份
        </span>
        <Select
          value={month}
          onValueChange={(value: string) => onMonthChange(value)}
        >
          <SelectTrigger className="h-9 w-full rounded-full bg-card text-[12px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="max-h-64">
            <SelectItem value="all">全部月份</SelectItem>
            {months.map((item: string) => (
              <SelectItem key={item} value={item}>
                {formatMonthLabel(item)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </label>

      <label className="space-y-1.5">
        <span className="block text-[11px] font-medium text-muted-foreground">
          排序
        </span>
        <Select
          value={sort}
          onValueChange={(value: string) => onSortChange(value as TxSortKey)}
        >
          <SelectTrigger className="h-9 w-full rounded-full bg-card text-[12px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </label>
    </div>

    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
      <p className="tnum text-[11px] text-muted-foreground" aria-live="polite">
        显示 {shownCount} / {totalCount} 笔
      </p>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 gap-1 rounded-full px-2.5 text-[11px]"
        disabled={!isDirty}
        onClick={onReset}
      >
        <RotateCcw className="size-3" />
        重置筛选
      </Button>
    </div>
  </div>
);

export default TransactionFilters;
