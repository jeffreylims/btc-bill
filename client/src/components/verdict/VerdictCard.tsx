import { useState } from 'react';
import { ChevronDown, ClipboardList, Info } from 'lucide-react';

import type { AddressVerdict } from '@shared/api.interface';
import { VERDICT_KIND_LABELS } from '@shared/api.interface';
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

const FACTUAL_DISCLAIMER =
  '仅陈述链上已发生的事实，不代表风险判断，也不构成投资建议。';

const VerdictCard = ({ verdict }: VerdictCardProps) => {
  const [open, setOpen] = useState(false);
  const safeVerdict = normalizeVerdict(verdict);
  const isUnknown = safeVerdict.verdict === 'unknown';

  return (
    <section
      className="surface-card rise relative overflow-hidden px-6 py-7 md:px-10 md:py-9"
      aria-live="polite"
    >
      <span
        className={cn(
          'absolute inset-y-0 left-0 w-[5px]',
          isUnknown ? 'bg-border' : 'bg-primary/65',
        )}
        aria-hidden="true"
      />

      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <p className="eyebrow">链上事实结论</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span
              className={cn(
                'inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold',
                isUnknown
                  ? 'bg-secondary text-muted-foreground'
                  : 'bg-primary/10 text-primary',
              )}
            >
              {VERDICT_KIND_LABELS[safeVerdict.verdict]}
            </span>
            <span className="text-[11px] text-muted-foreground">
              数据完整度 · {safeVerdict.dataCompleteness}
            </span>
          </div>

          <h2
            className={cn(
              'font-display mt-5 max-w-[820px] break-words text-balance text-[33px] font-semibold leading-[1.16] sm:text-[38px] md:text-[40px]',
              isUnknown ? 'text-muted-foreground' : 'text-foreground',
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
                查看事实明细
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
            isUnknown
              ? 'bg-secondary text-muted-foreground'
              : 'bg-primary/10 text-primary',
          )}
          aria-hidden="true"
        >
          <ClipboardList className="size-7 md:size-8" />
        </div>
      </div>

      <div className="mt-7 space-y-1.5 border-t border-border/60 pt-4 text-[10px] leading-5 text-muted-foreground">
        <p className="flex items-start gap-2">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          <span>{FACTUAL_DISCLAIMER}</span>
        </p>
        <p className="pl-5">
          基于最近一批可见记录（约最近 50 笔），不等于链上完整历史。
        </p>
      </div>
    </section>
  );
};

export default VerdictCard;
