import type { ReactNode } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Wallet,
} from 'lucide-react';

import type {
  ChainBillView,
  ViewMetricCard,
} from '@shared/api.interface';
import { cn } from '@/lib/utils';

import BillBadge from './BillBadge';
import { toneTextClass } from './bill-tone';

interface BillViewConclusionProps {
  view: ChainBillView;
}

const iconMap = {
  wallet: Wallet,
  in: ArrowDownLeft,
  out: ArrowUpRight,
  activity: Activity,
};

const MetricCard = ({
  metric,
  children,
}: {
  metric: ViewMetricCard;
  children?: ReactNode;
}) => {
  const Icon = iconMap[metric.icon];
  return (
    <div className="surface-soft min-w-0 p-4">
      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
        <Icon className="size-3.5 text-primary" strokeWidth={1.75} />
        <span>{metric.label}</span>
      </div>
      <p
        className={cn(
          'tnum mt-2 break-all text-[18px] font-semibold leading-tight',
          toneTextClass[metric.tone],
        )}
      >
        {metric.value}
      </p>
      <p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">
        {metric.hint}
      </p>
      {metric.extra ? (
        <p className="tnum mt-1 text-[10px] leading-4 text-primary">
          {metric.extra}
        </p>
      ) : null}
      {children}
    </div>
  );
};

const LatestPanel = ({ view }: BillViewConclusionProps) => {
  const latest = view.latest;
  return (
    <div className="surface-soft p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-semibold text-muted-foreground">
          最近一笔
        </p>
        {latest ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <BillBadge badge={latest.directionBadge} />
            {latest.badges.map((badge) => (
              <BillBadge key={badge.label} badge={badge} />
            ))}
          </div>
        ) : null}
      </div>
      {latest ? (
        <>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span
              className={cn(
                'tnum text-[22px] font-semibold leading-none',
                toneTextClass[latest.amount.tone],
              )}
            >
              {latest.amount.signedDisplay}
            </span>
            <span className="text-[11px] font-medium text-muted-foreground">
              {view.symbol}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {latest.amountLabel} · {latest.timeText}
          </p>
          <p className="mt-3 text-[12px] leading-5 text-foreground">
            {latest.summary}
          </p>
        </>
      ) : (
        <div className="mt-4 flex items-start gap-2 text-[12px] leading-5 text-muted-foreground">
          <Clock className="mt-0.5 size-4 shrink-0" />
          <p>{view.latestEmptyText}</p>
        </div>
      )}
      {view.pendingNotice ? (
        <p className="mt-3 border-t border-dashed border-border/60 pt-2.5 text-[11px] leading-5 text-status-pending">
          {view.pendingNotice}
        </p>
      ) : null}
    </div>
  );
};

const BillViewConclusion = ({ view }: BillViewConclusionProps) => {
  const [balance, ...batchMetrics] = view.metrics;
  if (view.conclusionLayout === 'stats') {
    return (
      <section
        className="surface-card p-5 md:p-6"
        data-ai-section-type="card-stat"
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {view.metrics.map((metric, index) => (
            <MetricCard key={metric.label} metric={metric}>
              {index === view.metrics.length - 1 && view.latest ? (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <BillBadge badge={view.latest.directionBadge} />
                  {view.latest.badges.map((badge) => (
                    <BillBadge key={badge.label} badge={badge} />
                  ))}
                  <span className="tnum text-[10px] text-muted-foreground">
                    {view.latest.hash.slice(0, 8)}…
                    {view.latest.hash.slice(-6)}
                  </span>
                </div>
              ) : null}
            </MetricCard>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      className="surface-card p-5 md:p-6"
      data-ai-section-type="card-stat"
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-8">
        <div>
          <div className="flex flex-wrap items-baseline gap-2">
            <h2 className="eyebrow">{view.balanceLabel}</h2>
            <span className="text-[10px] text-muted-foreground">
              来自链上全量统计
            </span>
          </div>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
            <span className="tnum text-[28px] font-semibold leading-none text-foreground md:text-[32px]">
              {balance?.value ?? view.balance.display}
            </span>
            <span className="text-[13px] font-medium text-muted-foreground">
              {view.symbol}
            </span>
          </p>
          <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
            {view.balanceNote}
          </p>
          {view.fiatText ? (
            <p className="mt-2 flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-[11px] leading-5 text-muted-foreground">
              <span>参考估值</span>
              <span className="tnum font-medium text-foreground">
                {view.fiatText}
              </span>
              <span className="text-[10px]">{view.fiatNote}</span>
            </p>
          ) : null}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {batchMetrics.map((metric) => (
              <MetricCard key={metric.label} metric={metric} />
            ))}
          </div>
        </div>
        <LatestPanel view={view} />
      </div>
    </section>
  );
};

export default BillViewConclusion;
