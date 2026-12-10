import { Info } from 'lucide-react';

import type { ChainBillView } from '@shared/api.interface';

interface BillViewLimitsProps {
  view: ChainBillView;
}

const BillViewLimits = ({ view }: BillViewLimitsProps) => (
  <section className="surface-card p-5 md:p-6">
    <div className="flex items-center gap-2">
      <Info className="size-4 text-primary" strokeWidth={1.75} />
      <h3 className="text-[14px] font-semibold tracking-[-0.01em]">
        {view.limitsTitle}
      </h3>
    </div>
    <ul className="mt-3 space-y-2">
      {view.limits.map((line) => (
        <li
          key={line}
          className="flex items-start gap-2 text-[11px] leading-5 text-muted-foreground"
        >
          <span className="mt-2 size-1 shrink-0 rounded-full bg-primary/50" />
          <span className="min-w-0 break-words">{line}</span>
        </li>
      ))}
    </ul>
    <p className="mt-3 border-t border-dashed border-border/60 pt-3 text-[10px] leading-5 text-muted-foreground">
      {view.scopeNote}
    </p>
  </section>
);

export default BillViewLimits;
