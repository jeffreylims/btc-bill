import type { ViewConclusion } from '@shared/api.interface';

interface BillHeadlineProps {
  conclusion: ViewConclusion;
}

const BillHeadline = ({ conclusion }: BillHeadlineProps) => (
  <section className="pb-5 pt-4 sm:pb-6">
    <p className="tnum text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
      {conclusion.kindLabel} · {conclusion.dataCompleteness}
    </p>
    <h2 className="font-display mt-2 text-[19px] font-semibold leading-[1.35] text-foreground sm:text-[24px]">
      {conclusion.headline}
    </h2>
    {conclusion.reasons.length > 0 ? (
      <ul className="mt-2.5 space-y-1">
        {conclusion.reasons.map((reason: string) => (
          <li
            key={reason}
            className="flex gap-2 text-[12px] leading-5 text-muted-foreground"
          >
            <span className="mt-[7px] block size-[3px] shrink-0 bg-primary" />
            <span className="min-w-0 break-words">{reason}</span>
          </li>
        ))}
      </ul>
    ) : null}
    <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
      {conclusion.disclaimer}
    </p>
  </section>
);

export default BillHeadline;
