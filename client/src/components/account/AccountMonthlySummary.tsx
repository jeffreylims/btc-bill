import { CalendarDays } from 'lucide-react';

import type {
  AccountAddressBill,
  AccountMonthlySummary as AccountMonth,
} from '@shared/api.interface';
import { formatMonthLabel } from '@client/src/utils/btc';
import {
  amountOrDash,
  formatAtomic,
  formatSignedAtomic,
  isZeroAtomic,
} from '@client/src/utils/account';
import { cn } from '@/lib/utils';

interface AccountMonthlySummaryProps {
  bill: AccountAddressBill;
}

const SectionHeading = () => (
  <div className="flex items-end justify-between gap-3">
    <div>
      <h2 className="text-[14px] font-semibold text-foreground">每月收付</h2>
      <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
        按北京时间归月，只统计已确认交易；自转单列，不重复计入收入或支出。
      </p>
    </div>
  </div>
);

const AccountMonthlySummary = ({ bill }: AccountMonthlySummaryProps) => {
  if (bill.monthlySummaries.length === 0) {
    return (
      <section className="space-y-3">
        <SectionHeading />
        <div className="surface-card flex flex-col items-center px-5 py-12 text-center">
          <span className="flex size-12 items-center justify-center rounded-[16px] bg-secondary text-primary">
            <CalendarDays className="size-5" aria-hidden="true" />
          </span>
          <p className="mt-4 text-[14px] font-semibold text-foreground">
            还没有可汇总的月份
          </p>
          <p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">
            有已确认交易后，这里会按月份列出笔数和收付合计。
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <SectionHeading />
      <div className="surface-card hidden overflow-hidden lg:block">
        <table className="w-full border-collapse text-[12px]">
          <thead>
            <tr className="border-b border-border/60 bg-secondary/55 text-left text-[11px] text-muted-foreground">
              <th className="px-4 py-3 font-medium">月份</th>
              <th className="px-4 py-3 font-medium">笔数</th>
              <th className="px-4 py-3 text-right font-medium">收入</th>
              <th className="px-4 py-3 text-right font-medium">支出</th>
              <th className="px-4 py-3 text-right font-medium">自转</th>
              <th className="px-4 py-3 text-right font-medium">
                {bill.feeLabel}合计
              </th>
              <th className="px-4 py-3 text-right font-medium">净额</th>
            </tr>
          </thead>
          <tbody>
            {bill.monthlySummaries.map((month: AccountMonth) => (
              <tr
                key={month.month}
                className="border-b border-border/60 transition-colors last:border-0 hover:bg-secondary/40"
              >
                <td className="tnum px-4 py-3 font-medium text-foreground">
                  {formatMonthLabel(month.month)}
                </td>
                <td className="tnum px-4 py-3 text-muted-foreground">
                  {month.txCount} 笔
                  {month.failedCount > 0 ? (
                    <span className="ml-1 text-status-expense">
                      失败 {month.failedCount}
                    </span>
                  ) : null}
                </td>
                <td className="tnum px-4 py-3 text-right text-status-income">
                  {isZeroAtomic(month.incomeAtomic)
                    ? '—'
                    : `+${formatAtomic(month.incomeAtomic, bill.decimals)}`}
                </td>
                <td className="tnum px-4 py-3 text-right text-status-expense">
                  {isZeroAtomic(month.expenseAtomic)
                    ? '—'
                    : `-${formatAtomic(month.expenseAtomic, bill.decimals)}`}
                </td>
                <td className="tnum px-4 py-3 text-right text-status-self">
                  {amountOrDash(month.selfAtomic, bill.decimals)}
                  {month.selfCount > 0 ? (
                    <span className="ml-1 text-[10px] text-muted-foreground">
                      {month.selfCount} 笔
                    </span>
                  ) : null}
                </td>
                <td className="tnum px-4 py-3 text-right text-muted-foreground">
                  {amountOrDash(month.feeAtomic, bill.decimals)}
                </td>
                <td
                  className={cn(
                    'tnum px-4 py-3 text-right font-medium',
                    BigInt(month.netAtomic) >= 0n
                      ? 'text-status-income'
                      : 'text-status-expense',
                  )}
                >
                  {formatSignedAtomic(month.netAtomic, bill.decimals)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 lg:hidden">
        {bill.monthlySummaries.map((month: AccountMonth) => (
          <div
            key={month.month}
            className="surface-card p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="tnum text-sm font-semibold text-foreground">
                {formatMonthLabel(month.month)}
              </p>
              <p className="tnum text-[11px] text-muted-foreground">
                {month.txCount} 笔
                {month.failedCount > 0
                  ? ` · 失败 ${month.failedCount}`
                  : ''}
              </p>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-[11px]">
              <div>
                <dt className="text-muted-foreground">收入</dt>
                <dd className="tnum mt-1 text-sm text-status-income">
                  {isZeroAtomic(month.incomeAtomic)
                    ? '—'
                    : `+${formatAtomic(month.incomeAtomic, bill.decimals)}`}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">支出</dt>
                <dd className="tnum mt-1 text-sm text-status-expense">
                  {isZeroAtomic(month.expenseAtomic)
                    ? '—'
                    : `-${formatAtomic(month.expenseAtomic, bill.decimals)}`}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">自转</dt>
                <dd className="tnum mt-1 text-sm text-status-self">
                  {amountOrDash(month.selfAtomic, bill.decimals)}
                  {month.selfCount > 0 ? `（${month.selfCount} 笔）` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">
                  {bill.feeLabel}合计
                </dt>
                <dd className="tnum mt-1 text-sm text-foreground">
                  {amountOrDash(month.feeAtomic, bill.decimals)}
                </dd>
              </div>
            </dl>
            <div className="mt-3 flex items-center justify-between border-t border-dashed border-border/60 pt-3 text-[11px]">
              <span className="text-muted-foreground">净额</span>
              <span
                className={cn(
                  'tnum text-sm font-semibold',
                  BigInt(month.netAtomic) >= 0n
                    ? 'text-status-income'
                    : 'text-status-expense',
                )}
              >
                {formatSignedAtomic(month.netAtomic, bill.decimals)}{' '}
                {bill.symbol}
              </span>
            </div>
          </div>
        ))}
      </div>
      <p className="tnum text-[10px] leading-5 text-muted-foreground">
        本次返回金额合计：收入{' '}
        {formatAtomic(
          bill.monthlySummaries
            .reduce((sum: bigint, month: AccountMonth) => {
              return sum + BigInt(month.incomeAtomic);
            }, 0n)
            .toString(),
          bill.decimals,
        )}{' '}
        {bill.symbol}｜支出{' '}
        {formatAtomic(
          bill.monthlySummaries
            .reduce((sum: bigint, month: AccountMonth) => {
              return sum + BigInt(month.expenseAtomic);
            }, 0n)
            .toString(),
          bill.decimals,
        )}{' '}
        {bill.symbol}
      </p>
    </section>
  );
};

export default AccountMonthlySummary;
