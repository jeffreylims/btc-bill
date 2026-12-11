import type { ChainBillView, ViewMetricCard } from '@shared/api.interface';
import { cn } from '@/lib/utils';

import { toneTextClass } from './bill-tone';

interface BillSummaryStripProps {
  view: ChainBillView;
}

const splitValue = (value: string): { amount: string; unit: string } => {
  const trimmed = value.trim();
  const gap = trimmed.lastIndexOf(' ');
  if (gap <= 0) {
    return { amount: trimmed, unit: '' };
  }
  return {
    amount: trimmed.slice(0, gap),
    unit: trimmed.slice(gap + 1),
  };
};

const pick = (
  metrics: ViewMetricCard[],
  icon: ViewMetricCard['icon'],
): ViewMetricCard | undefined =>
  metrics.find((metric: ViewMetricCard) => metric.icon === icon);

const Cell = ({
  metric,
  fallbackLabel,
  extra,
}: {
  metric: ViewMetricCard | undefined;
  fallbackLabel: string;
  extra?: string | null;
}) => {
  const value = metric ? splitValue(metric.value) : null;
  const size =
    metric && metric.value.length > 20
      ? 'clamp(15px, 1.4vw, 20px)'
      : 'clamp(16px, 2vw, 26px)';

  return (
    <div className="flex items-baseline justify-between gap-3 py-2.5 sm:block sm:px-5 sm:py-0">
      <p className="shrink-0 whitespace-nowrap text-[11px] text-muted-foreground sm:truncate">
        {metric?.label ?? fallbackLabel}
      </p>
      <p
        className={cn(
          'tnum min-w-0 text-right font-semibold leading-[1.15] tracking-[-0.03em] sm:mt-1.5 sm:text-left',
          metric ? toneTextClass[metric.tone] : 'text-foreground',
        )}
        style={{ fontSize: size }}
      >
        {value ? (
          <>
            <span className="break-all">{value.amount}</span>
            {value.unit ? (
              <span className="ml-1 whitespace-nowrap">{value.unit}</span>
            ) : null}
          </>
        ) : (
          '—'
        )}
      </p>
      {metric?.hint ? (
        <p className="mt-1.5 hidden text-[11px] leading-4 text-muted-foreground sm:line-clamp-2 sm:block">
          {metric.hint}
        </p>
      ) : null}
      {extra ? (
        <p className="tnum mt-1 hidden text-[10px] leading-4 text-muted-foreground sm:block">
          {extra}
        </p>
      ) : null}
    </div>
  );
};

const BillSummaryStrip = ({ view }: BillSummaryStripProps) => {
  const incoming = pick(view.metrics, 'in');
  const outgoing = pick(view.metrics, 'out');
  const balance = pick(view.metrics, 'wallet');

  return (
    <section
      className="flex flex-col divide-y divide-border py-2 sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:py-6"
      data-ai-section-type="card-stat"
    >
      <Cell metric={incoming} fallbackLabel="本批收到" />
      <Cell metric={outgoing} fallbackLabel="本批转出" />
      <Cell
        metric={balance}
        fallbackLabel={view.balanceLabel}
        extra={view.fiatText}
      />
    </section>
  );
};

export default BillSummaryStrip;
