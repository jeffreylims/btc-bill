import type { ChainBillView } from '@shared/api.interface';

interface BillViewLimitsProps {
  view: ChainBillView;
}

const BillViewLimits = ({ view }: BillViewLimitsProps) => (
  <section className="pt-7">
    <div className="flex items-baseline gap-2 border-b border-border pb-2.5">
      <h3 className="font-display text-[15px] font-semibold">
        {view.limitsTitle}
      </h3>
      <span className="tnum text-[11px] text-muted-foreground">
        {view.sourceName}
      </span>
    </div>
    <ul className="mt-2.5 space-y-1.5">
      {view.limits.map((line) => (
        <li
          key={line}
          className="flex items-start gap-2 text-[11px] leading-5 text-muted-foreground"
        >
          <span className="mt-[9px] block h-[2px] w-2.5 shrink-0 bg-primary/60" />
          <span className="min-w-0 break-words">{line}</span>
        </li>
      ))}
    </ul>
    <p className="mt-2.5 border-t border-dashed border-border pt-2.5 text-[10px] leading-5 text-muted-foreground">
      {view.scopeNote}
    </p>
  </section>
);

export default BillViewLimits;
