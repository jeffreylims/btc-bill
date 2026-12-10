import { ExternalLink } from 'lucide-react';

import type { ViewTx } from '@shared/api.interface';
import { cn } from '@/lib/utils';

import BillBadge from './BillBadge';
import { toneTextClass } from './bill-tone';
import { UniversalLink } from '@lark-apaas/client-toolkit/components/UniversalLink';

interface BillViewTransactionDetailProps {
  tx: ViewTx;
}

const BillViewTransactionDetail = ({
  tx,
}: BillViewTransactionDetailProps) => (
  <div className="space-y-3 border-t border-border/60 bg-secondary/20 px-3 py-4 md:px-4">
    <p className="text-[12px] leading-6 text-foreground">{tx.summary}</p>

    {tx.failure ? (
      <div className="rounded-[14px] border border-status-expense/25 bg-status-expense/5 p-3">
        <p className="text-[11px] font-semibold text-status-expense">
          {tx.failure.title}
        </p>
        <p className="mt-1.5 text-[11px] leading-5 text-foreground">
          {tx.failure.reason}
        </p>
        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
          {tx.failure.action}
        </p>
        <ul className="mt-2 space-y-0.5">
          {tx.failure.evidence.map((line) => (
            <li
              key={line}
              className="break-all text-[10px] leading-4 text-muted-foreground"
            >
              {line}
            </li>
          ))}
        </ul>
      </div>
    ) : null}

    <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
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
        <div key={group.title}>
          <p className="text-[10px] font-semibold text-muted-foreground">
            {group.title}
          </p>
          <div className="mt-1.5 space-y-1">
            {group.rows.map((row) => (
              <div
                key={`${group.title}-${row.address}-${row.amount}`}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded-[10px] bg-card px-2.5 py-1.5"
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

    <div className="flex flex-wrap items-center gap-3 border-t border-dashed border-border/60 pt-2.5">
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
