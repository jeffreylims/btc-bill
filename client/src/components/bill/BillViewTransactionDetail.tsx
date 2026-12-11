import { ExternalLink } from 'lucide-react';

import type { ViewTx } from '@shared/api.interface';
import { cn } from '@/lib/utils';

import { toneTextClass } from './bill-tone';
import { UniversalLink } from '@lark-apaas/client-toolkit/components/UniversalLink';

interface BillViewTransactionDetailProps {
  tx: ViewTx;
}

const BillViewTransactionDetail = ({
  tx,
}: BillViewTransactionDetailProps) => (
  <div className="space-y-3 border-t border-border/70 bg-muted/40 px-3 py-4 md:px-4">
    <p className="text-[12px] leading-6 text-foreground">{tx.summary}</p>

    {tx.failure ? (
      <div className="border-l-2 border-primary/60 pl-3">
        <p className="text-[11px] font-semibold text-primary">
          {tx.failure.title}
        </p>
        <p className="mt-1 text-[11px] leading-5 text-foreground">
          {tx.failure.reason}
        </p>
        <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
          {tx.failure.action}
        </p>
        <ul className="mt-1.5 space-y-0.5">
          {tx.failure.evidence.map((line) => (
            <li
              key={line}
              className="tnum break-all text-[10px] leading-4 text-muted-foreground"
            >
              {line}
            </li>
          ))}
        </ul>
      </div>
    ) : null}

    <div className="grid gap-x-4 gap-y-2 border-t border-border/70 pt-3 sm:grid-cols-2 lg:grid-cols-3">
      {tx.fields.map((field) => (
        <div key={field.label} className="min-w-0">
          <p className="text-[10px] text-muted-foreground">{field.label}</p>
          <p
            className={cn(
              'tnum break-all text-[11px] leading-5',
              toneTextClass[field.tone],
            )}
          >
            {field.value}
          </p>
          {field.hint ? (
            <p className="break-all text-[10px] leading-4 text-muted-foreground">
              {field.hint}
            </p>
          ) : null}
        </div>
      ))}
    </div>

    {tx.feeDetailText ? (
      <p className="text-[10px] leading-5 text-muted-foreground">
        {tx.feeDetailText}
      </p>
    ) : null}

    {tx.addressGroups.map((group) =>
      group.rows.length > 0 ? (
        <div key={group.title} className="border-t border-border/70 pt-2.5">
          <p className="text-[10px] font-semibold text-muted-foreground">
            {group.title}
          </p>
          <div className="mt-1">
            {group.rows.map((row) => (
              <div
                key={`${group.title}-${row.address}-${row.amount}`}
                className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/50 py-1 last:border-b-0"
              >
                <div className="min-w-0">
                  <p className="tnum break-all text-[10px] leading-4 text-foreground">
                    {row.address}
                  </p>
                  <p className="text-[9px] text-muted-foreground">
                    {row.label}
                  </p>
                </div>
                <p className="tnum text-[10px] font-medium text-foreground">
                  {row.amount}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null,
    )}

    {tx.contractLabel ? (
      <p className="text-[10px] leading-5 text-muted-foreground">
        {tx.contractLabel}：{tx.contractAddress ?? '接口不提供'}
      </p>
    ) : null}

    {tx.notes.map((note) => (
      <p key={note} className="text-[10px] leading-5 text-muted-foreground">
        {note}
      </p>
    ))}

    <div className="flex flex-wrap items-center gap-3 border-t border-dashed border-border pt-2.5">
      <p className="tnum min-w-0 flex-1 break-all text-[10px] text-muted-foreground">
        {tx.hash}
      </p>
      {tx.explorerUrl ? (
        <UniversalLink
          to={tx.explorerUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1 text-[10px] font-medium text-primary hover:underline"
        >
          区块浏览器
          <ExternalLink className="size-3" />
        </UniversalLink>
      ) : null}
    </div>
  </div>
);

export default BillViewTransactionDetail;
