import type {
  ChainBillView,
  ViewMonthCell,
  ViewMonthColumn,
  ViewMonthRow,
} from '@shared/api.interface';
import { cn } from '@/lib/utils';

import { toneTextClass } from './bill-tone';

interface BillViewMonthlyProps {
  view: ChainBillView;
}

const alignClass = (column: ViewMonthColumn): string =>
  column.align === 'right'
    ? 'text-right'
    : column.align === 'center'
      ? 'text-center'
      : 'text-left';

const MonthCell = ({
  column,
  cell,
  strong,
}: {
  column: ViewMonthColumn;
  cell: ViewMonthCell | undefined;
  strong?: boolean;
}) => (
  <td className={cn('py-2.5 pl-3 first:pl-0', alignClass(column))}>
    <span
      className={cn(
        'tnum break-all text-[11px] leading-5',
        strong ? 'font-semibold' : 'font-medium',
        cell ? toneTextClass[cell.tone] : 'text-muted-foreground',
      )}
    >
      {cell?.display ?? '—'}
    </span>
    {cell?.note ? (
      <span className="mt-0.5 block text-[10px] leading-4 text-muted-foreground">
        {cell.note}
      </span>
    ) : null}
  </td>
);

const MonthTable = ({
  monthly,
  columns,
  rows,
  total,
}: {
  monthly: ChainBillView['monthly'];
  columns: ViewMonthColumn[];
  rows: ViewMonthRow[];
  total: ViewMonthRow | null;
}) => (
  <div className="-mx-1 overflow-x-auto px-1">
    <table className="w-full min-w-[520px] border-collapse">
      <thead>
        <tr className="border-b border-border">
          {columns.map((column) => (
            <th
              key={column.key}
              className={cn(
                'whitespace-nowrap pb-1.5 pl-3 text-[10px] font-medium text-muted-foreground first:pl-0',
                alignClass(column),
              )}
            >
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className="border-b border-border/60">
            {columns.map((column) => (
              <MonthCell
                key={column.key}
                column={column}
                cell={row.cells[column.key]}
              />
            ))}
          </tr>
        ))}
        {total ? (
          <tr className="border-t border-border bg-muted/50">
            {columns.map((column) => (
              <MonthCell
                key={column.key}
                column={column}
                cell={total.cells[column.key]}
                strong
              />
            ))}
          </tr>
        ) : null}
      </tbody>
    </table>
    <p className="mt-2 text-[10px] leading-5 text-muted-foreground">
      {monthly.note}
    </p>
  </div>
);

const BillViewMonthly = ({ view }: BillViewMonthlyProps) => {
  const monthly = view.monthly;

  return (
    <section className="pt-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border pb-2.5">
        <h3 className="font-display text-[15px] font-semibold">
          {monthly.title}
        </h3>
        <p className="tnum text-[11px] text-muted-foreground">
          {monthly.summaryText}
        </p>
      </div>
      <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
        {monthly.subtitle}
      </p>

      {monthly.rows.length === 0 ? (
        <p className="mt-4 border border-dashed border-border px-4 py-4 text-[11px] text-muted-foreground">
          {monthly.emptyText}
        </p>
      ) : (
        <div className="mt-3">
          <MonthTable
            monthly={monthly}
            columns={monthly.columns}
            rows={monthly.rows}
            total={monthly.total}
          />
        </div>
      )}
    </section>
  );
};

export default BillViewMonthly;
