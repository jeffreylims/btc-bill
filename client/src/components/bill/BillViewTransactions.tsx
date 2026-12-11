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

const TxRow = ({ tx }: { tx: ViewTx }) => {
  const [open, setOpen] = useState(false);
  const shortHash = `${tx.hash.slice(0, 8)}…${tx.hash.slice(-6)}`;

  return (
    <>
      <tr className="border-b border-border/70 align-top">
        <td className="py-3 pr-2">
          <p className="tnum whitespace-nowrap text-[10px] text-foreground sm:text-[11px]">
            {tx.timeText}
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            {tx.confirmationText}
          </p>
        </td>
        <td className="py-3 pr-2">
          <div className="flex min-w-0 items-center gap-1 overflow-x-auto whitespace-nowrap">
            <BillBadge badge={tx.directionBadge} />
            {tx.badges.map((badge) => (
              <BillBadge key={badge.label} badge={badge} />
            ))}
            <span className="md:hidden">
              <BillBadge badge={tx.status} />
            </span>
          </div>
          <p className="mt-1 hidden text-[11px] leading-4 text-muted-foreground sm:line-clamp-1 sm:block">
            {tx.summary}
          </p>
        </td>
        <td className="py-3 pl-2 text-right">
          <p
            className={cn(
              'tnum break-all text-[12px] font-semibold leading-4',
              toneTextClass[tx.amount.tone],
            )}
          >
            {tx.amount.signedDisplay}
          </p>
          <p className="mt-0.5 break-words text-[10px] leading-4 text-muted-foreground">
            {tx.amountLabel}
          </p>
        </td>
        <td className="hidden py-3 pl-3 lg:table-cell">
          <p className="text-[10px] text-muted-foreground">{tx.feeLabel}</p>
          <p className="tnum break-all text-[11px] leading-4 text-foreground">
            {tx.fee.display}
          </p>
          <p className="text-[10px] leading-4 text-muted-foreground">
            {tx.feeOwnerText}
          </p>
        </td>
        <td className="hidden py-3 pl-3 md:table-cell">
          <BillBadge badge={tx.status} />
          <p className="tnum mt-1 text-[10px] text-muted-foreground">
            {shortHash}
          </p>
        </td>
        <td className="py-3 pl-1 text-right">
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-label={`${open ? '收起' : '展开'}这笔交易明细`}
            className="inline-flex size-7 items-center justify-center rounded-[2px] border border-transparent text-muted-foreground transition-colors hover:border-border hover:text-foreground focus-visible:outline-none focus-visible:ring-[2px] focus-visible:ring-ring/25"
          >
            <ChevronDown
              className={cn('size-3.5 transition-transform', open && 'rotate-180')}
            />
          </button>
        </td>
      </tr>
      {open ? (
        <tr className="border-b border-border/70">
          <td colSpan={6} className="p-0">
            <BillViewTransactionDetail tx={tx} />
          </td>
        </tr>
      ) : null}
    </>
  );
};

const BillViewTransactions = ({ view }: BillViewTransactionsProps) => {
  const pending = view.pendingTxs;
  const confirmed = view.txs;
  const isEmpty = pending.length === 0 && confirmed.length === 0;
  const feeLabel = confirmed[0]?.feeLabel ?? '费用';

  return (
    <section className="pt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border pb-2.5">
        <h3 className="font-display text-[15px] font-semibold">
          {view.txTitle}
        </h3>
        <p className="tnum text-[11px] text-muted-foreground">
          已确认 {confirmed.length} 笔
          {pending.length > 0
            ? ` · ${view.pendingTitle} ${pending.length} 笔`
            : ''}
        </p>
      </div>
      <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
        {view.txSubtitle}
      </p>

      {view.pendingNotice ? (
        <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-5 text-status-pending">
          <span className="mt-2 block h-[2px] w-3 shrink-0 bg-status-pending" />
          <span className="min-w-0">{view.pendingNotice}</span>
        </p>
      ) : null}

      {isEmpty ? (
        <div className="mt-4 flex items-start gap-2.5 border border-dashed border-border px-4 py-4">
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
        <div className="mt-3">
          <table className="w-full table-fixed border-collapse">
            <thead>
              <tr className="border-b border-border text-[10px] text-muted-foreground">
                <th className="w-[92px] pb-1.5 pr-2 text-left font-medium sm:w-[104px]">
                  时间
                </th>
                <th className="pb-1.5 pr-2 text-left font-medium">方向与说明</th>
                <th className="w-[100px] pb-1.5 pl-2 text-right font-medium sm:w-[150px]">
                  金额
                </th>
                <th className="hidden w-[150px] pb-1.5 pl-3 text-left font-medium lg:table-cell">
                  {feeLabel}
                </th>
                <th className="hidden w-[118px] pb-1.5 pl-3 text-left font-medium md:table-cell">
                  状态
                </th>
                <th className="w-8 pb-1.5 pl-1">
                  <span className="sr-only">展开明细</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {pending.length > 0 ? (
                <tr>
                  <td colSpan={6} className="pt-3">
                    <p className="text-[11px] font-semibold text-status-pending">
                      {view.pendingTitle}
                      <span className="ml-2 font-normal text-muted-foreground">
                        {view.pendingSubtitle}
                      </span>
                    </p>
                  </td>
                </tr>
              ) : null}
              {pending.map((tx: ViewTx) => (
                <TxRow key={tx.key} tx={tx} />
              ))}
              {confirmed.map((tx: ViewTx) => (
                <TxRow key={tx.key} tx={tx} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {view.truncated ? (
        <p className="mt-3 border-t border-dashed border-border pt-2.5 text-[10px] leading-5 text-muted-foreground">
          本次只拉到最近一批记录，链上还有更早的历史，未包含在本页。
        </p>
      ) : null}
    </section>
  );
};

export default BillViewTransactions;
