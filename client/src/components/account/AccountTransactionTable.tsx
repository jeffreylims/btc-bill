import { Fragment, useState } from 'react';
import { ChevronDown, ChevronUp, Inbox } from 'lucide-react';

import type { AccountAddressBill, AccountTxItem } from '@shared/api.interface';
import {
  formatBlockTime,
  shortenMiddle,
} from '@client/src/utils/btc';
import { formatAtomic } from '@client/src/utils/account';
import {
  accountTxAmountClass,
  accountTxAmountLabel,
  accountTxAmountText,
} from '@client/src/utils/account-summary';
import { cn } from '@/lib/utils';

import AccountDirectionBadge from './AccountDirectionBadge';
import AccountStatusBadge from './AccountStatusBadge';
import AccountTransactionDetail from './AccountTransactionDetail';

interface AccountTransactionTableProps {
  bill: AccountAddressBill;
}

const EmptyState = ({ symbol }: { symbol: string }) => (
  <div className="rounded-lg border border-dashed border-border bg-card px-5 py-10 text-center">
    <Inbox className="mx-auto size-6 text-muted-foreground" />
    <p className="mt-3 text-sm text-foreground">这个地址还没有本批交易</p>
    <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
      公开接口只返回最近一批 {symbol} 主币交易，冷钱包或新地址常见为空。
    </p>
  </div>
);

const AccountTransactionTable = ({ bill }: AccountTransactionTableProps) => {
  const [openHash, setOpenHash] = useState<string | null>(null);
  const toggle = (hash: string): void => {
    setOpenHash((current: string | null) => (current === hash ? null : hash));
  };

  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-[18px] leading-7 text-foreground">
            逐笔明细
          </h2>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
            本次返回 {bill.confirmedTxs.length} 笔，失败{' '}
            {bill.failedCount} 笔，合约/代币转账{' '}
            {bill.contractTransferCount} 笔。点「详情」看地址、金额口径和失败原因。
          </p>
        </div>
      </div>

      {bill.confirmedTxs.length === 0 ? (
        <EmptyState symbol={bill.symbol} />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-lg border border-border bg-card lg:block">
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left text-[11px] text-muted-foreground">
                  <th className="w-[140px] px-4 py-3 font-medium">日期</th>
                  <th className="w-[76px] px-4 py-3 font-medium">方向</th>
                  <th className="w-[150px] px-4 py-3 text-right font-medium">
                    金额（{bill.symbol}）
                  </th>
                  <th className="w-[120px] px-4 py-3 text-right font-medium">
                    {bill.feeLabel}
                  </th>
                  <th className="w-[86px] px-4 py-3 font-medium">状态</th>
                  <th className="w-[84px] px-4 py-3 text-right font-medium">
                    确认
                  </th>
                  <th className="px-4 py-3 font-medium">交易哈希</th>
                  <th className="w-[88px] whitespace-nowrap px-4 py-3 text-right font-medium">
                    详情
                  </th>
                </tr>
              </thead>
              <tbody>
                {bill.confirmedTxs.map((tx: AccountTxItem) => {
                  const expanded = openHash === tx.hash;
                  return (
                    <Fragment key={tx.hash}>
                      <tr
                        className={cn(
                          'border-b border-border/70 transition-colors last:border-0',
                          expanded ? 'bg-muted/40' : 'hover:bg-muted/30',
                        )}
                      >
                        <td className="tnum px-4 py-3 text-muted-foreground">
                          {formatBlockTime(tx.blockTime)}
                        </td>
                        <td className="px-4 py-3">
                          <AccountDirectionBadge tx={tx} />
                        </td>
                        <td
                          className={cn(
                            'tnum px-4 py-3 text-right font-medium',
                            accountTxAmountClass(tx),
                          )}
                        >
                          {accountTxAmountText(tx, bill.decimals)}
                          <p className="mt-0.5 text-[10px] font-normal text-muted-foreground">
                            {accountTxAmountLabel(tx, bill.feeLabel)}
                          </p>
                        </td>
                        <td className="tnum px-4 py-3 text-right text-muted-foreground">
                          {formatAtomic(tx.feeAtomic, bill.decimals)}
                        </td>
                        <td className="px-4 py-3">
                          <AccountStatusBadge tx={tx} />
                        </td>
                        <td className="tnum px-4 py-3 text-right text-muted-foreground">
                          {tx.confirmations.toLocaleString('zh-CN')}
                        </td>
                        <td className="tnum px-4 py-3 text-muted-foreground">
                          {shortenMiddle(tx.hash, 12, 8)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            aria-expanded={expanded}
                            aria-label={`查看交易 ${tx.hash} 详情`}
                            onClick={() => toggle(tx.hash)}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-1 text-[11px] text-primary transition-colors hover:bg-primary/5"
                          >
                            {expanded ? '收起' : '详情'}
                            {expanded ? (
                              <ChevronUp className="size-3.5" />
                            ) : (
                              <ChevronDown className="size-3.5" />
                            )}
                          </button>
                        </td>
                      </tr>
                      {expanded ? (
                        <tr className="border-b border-border/70 last:border-0">
                          <td colSpan={8} className="px-4 py-3">
                            <AccountTransactionDetail tx={tx} bill={bill} />
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 lg:hidden">
            {bill.confirmedTxs.map((tx: AccountTxItem) => {
              const expanded = openHash === tx.hash;
              return (
                <div
                  key={tx.hash}
                  className="overflow-hidden rounded-lg border border-border bg-card"
                >
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="tnum text-[11px] text-muted-foreground">
                          {formatBlockTime(tx.blockTime)}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <AccountDirectionBadge tx={tx} />
                          <AccountStatusBadge tx={tx} />
                        </div>
                      </div>
                      <p
                        className={cn(
                          'tnum shrink-0 text-right text-[15px] font-semibold',
                          accountTxAmountClass(tx),
                        )}
                      >
                        {accountTxAmountText(tx, bill.decimals)}
                        <span className="block text-[10px] font-normal text-muted-foreground">
                          {bill.symbol}
                        </span>
                      </p>
                    </div>
                    <p className="mt-2 text-[10px] text-muted-foreground">
                      {accountTxAmountLabel(tx, bill.feeLabel)} · 确认{' '}
                      {tx.confirmations.toLocaleString('zh-CN')}
                    </p>
                    <button
                      type="button"
                      aria-expanded={expanded}
                      aria-label={`查看交易 ${tx.hash} 详情`}
                      onClick={() => toggle(tx.hash)}
                      className="mt-3 flex w-full items-center justify-between rounded-md border border-border px-3 py-2 text-[11px] text-primary transition-colors hover:border-primary/40 hover:bg-primary/5"
                    >
                      <span className="tnum truncate">
                        {shortenMiddle(tx.hash, 14, 8)}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1">
                        {expanded ? '收起' : '详情'}
                        {expanded ? (
                          <ChevronUp className="size-3.5" />
                        ) : (
                          <ChevronDown className="size-3.5" />
                        )}
                      </span>
                    </button>
                  </div>
                  {expanded ? (
                    <div className="border-t border-border p-3.5 pt-3">
                      <AccountTransactionDetail tx={tx} bill={bill} />
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};

export default AccountTransactionTable;
