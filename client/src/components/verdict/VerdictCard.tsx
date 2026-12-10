import { useState } from 'react';
import {
  ChevronDown,
  CircleHelp,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';

import type {
  AddressVerdict,
  VerdictLevel,
} from '@shared/api.interface';
import { VERDICT_LEVEL_LABELS } from '@shared/api.interface';
import { Button } from '@client/src/components/ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@client/src/components/ui/collapsible';
import {
  normalizeVerdict,
} from '@client/src/utils/verdict';
import { cn } from '@/lib/utils';

interface VerdictCardProps {
  verdict: AddressVerdict | null | undefined;
}

const LEVEL_STYLES: Record<
  VerdictLevel,
  {
    panel: string;
    badge: string;
    headline: string;
    icon: string;
  }
> = {
  safe: {
    panel: 'border-status-income/30 bg-status-income-soft/40',
    badge:
      'border-status-income/30 bg-status-income-soft text-status-income',
    headline: 'text-status-income',
    icon: 'text-status-income',
  },
  caution: {
    panel: 'border-status-pending/30 bg-status-pending-soft/50',
    badge:
      'border-status-pending/30 bg-status-pending-soft text-status-pending',
    headline: 'text-status-pending',
    icon: 'text-status-pending',
  },
  danger: {
    panel: 'border-status-expense/30 bg-status-expense-soft/50',
    badge:
      'border-status-expense/30 bg-status-expense-soft text-status-expense',
    headline: 'text-status-expense',
    icon: 'text-status-expense',
  },
  unknown: {
    panel: 'border-border bg-muted/30',
    badge: 'border-border bg-muted text-muted-foreground',
    headline: 'text-foreground',
    icon: 'text-muted-foreground',
  },
};

const LEVEL_ICONS = {
  safe: ShieldCheck,
  caution: ShieldAlert,
  danger: TriangleAlert,
  unknown: CircleHelp,
};

const VerdictCard = ({ verdict }: VerdictCardProps) => {
  const [open, setOpen] = useState(false);
  const safeVerdict = normalizeVerdict(verdict);
  const styles = LEVEL_STYLES[safeVerdict.level];
  const LevelIcon = LEVEL_ICONS[safeVerdict.level];

  return (
    <section
      className={cn('rounded-lg border p-5 md:p-6', styles.panel)}
      data-ai-section-type="card-stat"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cn(
              'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-background/70',
              styles.icon,
            )}
            aria-hidden="true"
          >
            <LevelIcon className="size-5" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium tracking-wide text-muted-foreground">
              打钱前先看结论
            </p>
            <h2
              className={cn(
                'mt-1 break-words text-xl font-semibold leading-8 md:text-2xl',
                styles.headline,
              )}
            >
              {safeVerdict.headline}
            </h2>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span
            className={cn(
              'rounded-md border px-2.5 py-1 text-[11px] font-medium',
              styles.badge,
            )}
          >
            {VERDICT_LEVEL_LABELS[safeVerdict.level]}
          </span>
          <span className="text-[10px] text-muted-foreground">
            规则置信度 {Math.round(safeVerdict.confidence * 100)}%
          </span>
        </div>
      </div>

      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="group mt-4 h-8 gap-1 px-2 text-[12px] text-foreground/80"
          >
            为什么这么判断
            <ChevronDown
              className={cn(
                'size-3.5 transition-transform group-data-[state=open]:rotate-180',
              )}
            />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ul className="mt-2 space-y-2 border-t border-border/70 pt-3">
            {safeVerdict.reasons.map((reason: string, index: number) => (
              <li
                key={`${index}-${reason}`}
                className="flex items-start gap-2 text-[12px] leading-5 text-foreground/80"
              >
                <span
                  className="mt-2 size-1 shrink-0 rounded-full bg-current"
                  aria-hidden="true"
                />
                <span className="break-words">{reason}</span>
              </li>
            ))}
          </ul>
        </CollapsibleContent>
      </Collapsible>

      <p className="mt-3 border-t border-border/70 pt-3 text-[10px] leading-5 text-muted-foreground">
        基于最近一批可见记录（约最近 50
        笔），不等于链上完整历史；规则只陈述链上特征，不做身份定性。
      </p>
    </section>
  );
};

export default VerdictCard;
