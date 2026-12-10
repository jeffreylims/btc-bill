import { useState } from 'react';
import { ChevronDown, Inbox } from 'lucide-react';

import type { ChainBillView, ViewTx } from '@shared/api.interface';
import { cn } from '@/lib/utils';

import BillBadge from './BillBadge';
import BillViewTransactionDetail from './BillViewTransactionDetail';
import { toneTextClass } from './bill-tone';

interface BillViewTransactionsProps {
  view: ChainBillView;
}

const Row = ({ tx }: { tx: ViewTx }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-border/50 last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className={cn(
          'grid w-full grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_minmax(0,1.2fr)] items-center gap-3 px-1 py-3 text-left transition-colors hover:bg-secondary/30 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)]',
        )}
      >
        <div className="min-w-0">
          <p className="tnum text-[11px] font-medium text-foreground">
            {tx.timeText}
          </p>
          <p className="text-[10px] text-muted-foreground">
            {tx.confirmationText}
          </p>
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <BillBadge badge={tx.directionBadge} />
            {tx.badges.map((badge) => (
              <BillBadge key={badge.label} badge={badge} />
            ))}
          </div>
          <p className="mt-1 truncate text-[10px] text-muted-foreground">
            {tx.summary}
          </p>
        </div>
        <div className="min-w-0 text-right">
          <p
            className={cn(
              'tnum break-all text-[12px] font-semibold',
              toneTextClass[tx.amount.tone],
            )}
          >
            {tx.amount.signedDisplay}
          </p>
          <p className="text-[10px] text-muted-foreground">{tx.amountLabel}</p>
        </div>
        <div className="hidden min-w-0 lg:block">
          <p className="text-[10px] text-muted-foreground">{tx.feeLabel}</p>
          <p className="tnum break-all text-[11px] text-foreground">
            {tx.fee.display}
          </p>
          <p className="text-[9px] text-muted-foreground">{tx.feeOwnerText}</p>
        </div>
        <div className="hidden min-w-0 lg:block">
          <BillBadge badge={tx.status} />
          <p className="tnum mt-1 truncate text-[10px] text-muted-foreground">
            {tx.hash.slice(0, 10)}…{tx.hash.slice(-8)}
          </p>
        </div>
        <ChevronDown
          className={cn(
            'size-3.5 shrink-0 justify-self-end text-muted-foreground transition-transform lg:justify-self-auto',
            open && 'rotate-180',
          )}
        />
      </button>
      {open ? <BillViewTransactionDetail tx={tx} /> : null}
    </div>
  );
};

const BillViewTransactions = ({ view }: BillViewTransactionsProps) => {
  const pending = view.pendingTxs;
  const confirmed = view.txs;
  const isEmpty = pending.length === 0 && confirmed.length === 0;

  return (
    <section className="surface-card p-5 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-[14px] font-semibold tracking-[-0.01em]">
            {view.txTitle}
          </h3>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
            {view.txSubtitle}
          </p>
        </div>
        <p className="text-[10px] text-muted-foreground">
          已确认 {confirmed.length} 笔
          {pending.length > 0 ? ` · ${view.pendingTitle} ${pending.length} 笔` : ''}
        </p>
      </div>

      {isEmpty ? (
        <div className="mt-5 flex items-start gap-3 rounded-[16px] bg-secondary/40 p-4">
          <Inbox className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div>
            <p className="text-[12px] font-medium text-foreground">
              {view.emptyTitle}
            </p>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
              {view.emptyText}
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)_16px] gap-3 border-b border-border/60 px-1 pb-2 text-[10px] font-medium text-muted-foreground lg:grid">
            <span>时间</span>
            <span>方向与说明</span>
            <span className="text-right">金额</span>
            <span>{view.txs[0]?.feeLabel ?? '费用'}</span>
            <span>状态</span>
            <span />
          </div>

          {pending.length > 0 ? (
            <div className="pt-3">
              <div className="flex flex-wrap items-baseline gap-2">
                <p className="text-[11px] font-semibold text-status-pending">
                  {view.pendingTitle}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {view.pendingSubtitle}
                </p>
              </div>
              <div className="mt-1">
                {pending.map((tx) => (
                  <Row key={tx.key} tx={tx} />
                ))}
              </div>
            </div>
          ) : null}

          {confirmed.length > 0 ? (
            <div className="pt-3">
              <div className="mt-1">
                {confirmed.map((tx) => (
                  <Row key={tx.key} tx={tx} />
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {view.truncated ? (
        <p className="mt-4 border-t border-dashed border-border/60 pt-3 text-[10px] leading-5 text-muted-foreground">
          本次只拉到最近一批记录，链上还有更早的历史，未包含在本页。
        </p>
      ) : null}
    </section>
  );
};

export default BillViewTransactions;
