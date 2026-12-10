import { useState } from 'react';
import {
  ChevronDown,
  CircleHelp,
  Info,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';

import type {
  AddressVerdict,
  VerdictLevel,
} from '@shared/api.interface';
import { VERDICT_LEVEL_LABELS } from '@shared/api.interface';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@client/src/components/ui/collapsible';
import { normalizeVerdict } from '@client/src/utils/verdict';
import { cn } from '@/lib/utils';

interface VerdictCardProps {
  verdict: AddressVerdict | null | undefined;
}

const LEVEL_STYLES: Record<
  VerdictLevel,
  {
    rail: string;
    badge: string;
    headline: string;
    iconWrap: string;
  }
> = {
  safe: {
    rail: 'bg-status-income',
    badge: 'bg-status-income-soft text-status-income',
    headline: 'text-status-income',
    iconWrap: 'bg-status-income-soft text-status-income',
  },
  caution: {
    rail: 'bg-status-pending',
    badge: 'bg-status-pending-soft text-status-pending',
    headline: 'text-status-pending',
    iconWrap: 'bg-status-pending-soft text-status-pending',
  },
  danger: {
    rail: 'bg-status-expense',
    badge: 'bg-status-expense-soft text-status-expense',
    headline: 'text-status-expense',
    iconWrap: 'bg-status-expense-soft text-status-expense',
  },
  unknown: {
    rail: 'bg-status-self/50',
    badge: 'bg-secondary text-muted-foreground',
    headline: 'text-muted-foreground',
    iconWrap: 'bg-secondary text-muted-foreground',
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
      className="surface-card rise relative overflow-hidden px-6 py-7 md:px-10 md:py-9"
      aria-live="polite"
    >
      <span
        className={cn('absolute inset-y-0 left-0 w-[5px]', styles.rail)}
        aria-hidden="true"
      />

      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <p className="eyebrow">打钱前结论</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold',
                styles.badge,
              )}
            >
              <LevelIcon className="size-3.5" aria-hidden="true" />
              {VERDICT_LEVEL_LABELS[safeVerdict.level]}
            </span>
            <span className="text-[11px] text-muted-foreground">
              规则置信度 {Math.round(safeVerdict.confidence * 100)}%
            </span>
          </div>

          <h2
            className={cn(
              'font-display mt-5 max-w-[720px] break-words text-balance text-[33px] font-semibold leading-[1.16] sm:text-[38px] md:text-[44px]',
              styles.headline,
            )}
          >
            {safeVerdict.headline}
          </h2>

          <Collapsible open={open} onOpenChange={setOpen}>
            <CollapsibleTrigger asChild>
              <button
                type="button"
                className="group mt-5 inline-flex items-center gap-1.5 rounded-full text-[12px] font-medium text-foreground/75 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/15"
              >
                为什么这么判断
                <ChevronDown
                  className={cn(
                    'size-3.5 transition-transform duration-200 group-data-[state=open]:rotate-180',
                  )}
                />
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <ul className="mt-4 max-w-[660px] space-y-2.5 border-t border-border/60 pt-4">
                {safeVerdict.reasons.map(
                  (reason: string, index: number) => (
                    <li
                      key={`${index}-${reason}`}
                      className="flex items-start gap-3 text-[13px] leading-6 text-foreground/80"
                    >
                      <span className="tnum mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-secondary text-[10px] font-semibold text-muted-foreground">
                        {index + 1}
                      </span>
                      <span className="min-w-0 break-words">{reason}</span>
                    </li>
                  ),
                )}
              </ul>
            </CollapsibleContent>
          </Collapsible>
        </div>

        <div
          className={cn(
            'hidden size-16 shrink-0 items-center justify-center rounded-[20px] sm:flex md:size-20',
            styles.iconWrap,
          )}
          aria-hidden="true"
        >
          <LevelIcon className="size-7 md:size-8" />
        </div>
      </div>

      <p className="mt-7 flex items-start gap-2 border-t border-border/60 pt-4 text-[10px] leading-5 text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        <span>
          基于最近一批可见记录（约最近 50
          笔），不等于链上完整历史；规则只陈述链上特征，不做身份定性。
        </span>
      </p>
    </section>
  );
};

export default VerdictCard;
