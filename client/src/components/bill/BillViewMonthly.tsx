import type {
  ChainBillView,
  ViewMonthCell,
  ViewMonthColumn,
} from '@shared/api.interface';
import { cn } from '@/lib/utils';

import { toneTextClass } from './bill-tone';

interface BillViewMonthlyProps {
  view: ChainBillView;
}

const Cell = ({
  column,
  cell,
  strong,
}: {
  column: ViewMonthColumn;
  cell: ViewMonthCell | undefined;
  strong?: boolean;
}) => (
  <div
    className={cn(
      'min-w-0 lg:flex-1',
      column.align === 'right'
        ? 'text-right'
        : column.align === 'center'
          ? 'text-center'
          : 'text-left',
    )}
  >
    <p className="text-[10px] text-muted-foreground lg:hidden">
      {column.label}
    </p>
    <p
      className={cn(
        'tnum break-all text-[11px] leading-5',
        strong ? 'font-semibold' : 'font-medium',
        cell ? toneTextClass[cell.tone] : 'text-muted-foreground',
      )}
    >
      {cell?.display ?? '—'}
    </p>
    {cell?.note ? (
      <p className="text-[10px] leading-4 text-muted-foreground">
        {cell.note}
      </p>
    ) : null}
  </div>
);

const BillViewMonthly = ({ view }: BillViewMonthlyProps) => {
  const monthly = view.monthly;
  return (
    <section className="surface-card p-5 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-[14px] font-semibold tracking-[-0.01em]">
            {monthly.title}
          </h3>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {monthly.subtitle}
          </p>
        </div>
        <p className="text-[10px] text-muted-foreground">
          {monthly.summaryText}
        </p>
      </div>

      {monthly.rows.length === 0 ? (
        <p className="mt-4 text-[11px] text-muted-foreground">
          {monthly.emptyText}
        </p>
      ) : (
        <>
          <div
            className="mt-4 hidden gap-3 border-b border-border/60 pb-2 lg:grid"
            style={{
              gridTemplateColumns: `repeat(${monthly.columns.length}, minmax(0, 1fr))`,
            }}
          >
            {monthly.columns.map((column) => (
              <p
                key={column.key}
                className={cn(
                  'text-[10px] font-medium text-muted-foreground',
                  column.align === 'right'
                    ? 'text-right'
                    : column.align === 'center'
                      ? 'text-center'
                      : 'text-left',
                )}
              >
                {column.label}
              </p>
            ))}
          </div>
          <div className="divide-y divide-border/50">
            {monthly.rows.map((row) => (
              <div
                key={row.key}
                className="grid grid-cols-2 gap-3 py-3 lg:flex"
              >
                {monthly.columns.map((column) => (
                  <Cell
                    key={column.key}
                    column={column}
                    cell={row.cells[column.key]}
                  />
                ))}
              </div>
            ))}
          </div>
          {monthly.total ? (
            <div
              className="mt-1 grid grid-cols-2 gap-3 rounded-[14px] bg-secondary/45 px-3 py-3 lg:flex"
            >
              {monthly.columns.map((column) => (
                <Cell
                  key={column.key}
                  column={column}
                  cell={monthly.total?.cells[column.key]}
                  strong
                />
              ))}
            </div>
          ) : null}
        </>
      )}
      <p className="mt-4 border-t border-dashed border-border/60 pt-3 text-[10px] leading-5 text-muted-foreground">
        {monthly.note}
      </p>
    </section>
  );
};

export default BillViewMonthly;
