import { CalendarRange } from 'lucide-react';

import type { BtcMonthlySummary, BtcTxItem } from '@shared/api.interface';
import {
  formatBtc,
  formatMonthLabel,
  formatSignedBtc,
} from '@client/src/utils/btc';
import { getConfirmedTotals } from '@client/src/utils/bill-document';

import GlossaryTerm from './GlossaryTerm';

interface MonthlySummaryProps {
  summaries: BtcMonthlySummary[];
  confirmedTxs: BtcTxItem[];
}

const netClass = (netSat: number): string =>
  netSat > 0
    ? 'text-status-income'
    : netSat < 0
      ? 'text-status-expense'
      : 'text-muted-foreground';

const incomeClass = (sat: number): string =>
  sat > 0 ? 'text-status-income' : 'text-muted-foreground';

const expenseClass = (sat: number): string =>
  sat > 0 ? 'text-status-expense' : 'text-muted-foreground';

const MonthlySummary = ({ summaries, confirmedTxs }: MonthlySummaryProps) => {
  const totals = getConfirmedTotals(confirmedTxs);

  return (
    <section className="surface-card overflow-hidden">
      <header className="flex flex-wrap items-end justify-between gap-2 border-b border-border/60 px-5 py-4">
        <div>
          <h2 className="text-[14px] font-semibold tracking-[-0.01em]">
            每月收付
          </h2>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
            按北京时间归月，只算下面明细里已确认的交易
          </p>
        </div>
        <span className="text-[11px] leading-5 text-muted-foreground">
          {summaries.length} 个月 · {totals.count} 笔
        </span>
      </header>

      {summaries.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-12 text-center">
          <span className="flex size-12 items-center justify-center rounded-[16px] bg-secondary text-primary">
            <CalendarRange className="size-5" />
          </span>
          <p className="mt-4 text-[14px] font-semibold tracking-[-0.01em]">
            还没有已确认交易，暂时算不出每月收付。
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="hidden w-full min-w-[580px] text-[13px] md:table">
            <thead>
              <tr className="border-b border-border/60 bg-secondary/55 text-[11px] text-muted-foreground">
                <th className="px-4 py-2.5 text-left font-medium md:px-5">
                  月份
                </th>
                <th className="px-3 py-2.5 text-right font-medium">笔数</th>
                <th className="px-3 py-2.5 text-right font-medium">
                  转账到账 (<GlossaryTerm term="btc">BTC</GlossaryTerm>)
                </th>
                <th className="px-3 py-2.5 text-right font-medium">
                  实际扣款 (<GlossaryTerm term="btc">BTC</GlossaryTerm>)
                </th>
                <th className="px-4 py-2.5 text-right font-medium md:px-5">
                  净额 (<GlossaryTerm term="btc">BTC</GlossaryTerm>)
                </th>
              </tr>
            </thead>
            <tbody>
              {summaries.map((month: BtcMonthlySummary) => (
                <tr
                  key={month.month}
                  className="border-b border-border/60 transition-colors last:border-0 hover:bg-secondary/40"
                >
                  <td className="px-4 py-3 font-medium md:px-5">
                    {formatMonthLabel(month.month)}
                  </td>
                  <td className="tnum px-3 py-3 text-right text-muted-foreground">
                    {month.txCount}
                    {month.coinbaseCount > 0 ? (
                      <span className="mt-0.5 block text-[10px] font-normal">
                        含奖励 {month.coinbaseCount} 笔
                      </span>
                    ) : null}
                  </td>
                  <td
                    className={`tnum px-3 py-3 text-right ${incomeClass(month.incomeSat)}`}
                  >
                    {formatBtc(month.incomeSat)}
                    {month.coinbaseSat > 0 ? (
                      <span className="mt-0.5 block text-[10px] font-normal text-primary">
                        系统奖励 +{formatBtc(month.coinbaseSat)}
                      </span>
                    ) : null}
                  </td>
                  <td
                    className={`tnum px-3 py-3 text-right ${expenseClass(month.expenseSat)}`}
                  >
                    {formatBtc(month.expenseSat)}
                  </td>
                  <td
                    className={`tnum px-4 py-3 text-right font-medium md:px-5 ${netClass(
                      month.netSat,
                    )}`}
                  >
                    {formatSignedBtc(month.netSat)}
                  </td>
                </tr>
              ))}
              <tr className="border-t border-border/60 bg-secondary/45 text-[12px] font-medium">
                <td className="px-4 py-3 md:px-5">合计</td>
                <td className="tnum px-3 py-3 text-right">
                  {totals.count}
                  {totals.coinbaseCount > 0 ? (
                    <span className="mt-0.5 block text-[10px] font-normal">
                      含奖励 {totals.coinbaseCount} 笔
                    </span>
                  ) : null}
                </td>
                <td
                  className={`tnum px-3 py-3 text-right ${incomeClass(totals.incomeSat)}`}
                >
                  {formatBtc(totals.incomeSat)}
                  {totals.coinbaseSat > 0 ? (
                    <span className="mt-0.5 block text-[10px] font-normal text-primary">
                      系统奖励 +{formatBtc(totals.coinbaseSat)}
                    </span>
                  ) : null}
                </td>
                <td
                  className={`tnum px-3 py-3 text-right ${expenseClass(totals.expenseSat)}`}
                >
                  {formatBtc(totals.expenseSat)}
                </td>
                <td
                  className={`tnum px-4 py-3 text-right md:px-5 ${netClass(
                    totals.netSat,
                  )}`}
                >
                  {formatSignedBtc(totals.netSat)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {summaries.length === 0 ? null : (
        <div className="divide-y divide-border/60 md:hidden">
          {summaries.map((month: BtcMonthlySummary) => (
            <div key={month.month} className="px-4 py-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-medium">
                  {formatMonthLabel(month.month)}
                </span>
                <span
                  className={`tnum text-[13px] font-medium ${netClass(
                    month.netSat,
                  )}`}
                >
                  {formatSignedBtc(month.netSat)}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                <span className="tnum">
                  {month.txCount} 笔
                  {month.coinbaseCount > 0
                    ? `（含奖励 ${month.coinbaseCount} 笔）`
                    : ''}
                </span>
                <span className="tnum">
                  转账到账{' '}
                  <b
                    className={`font-medium ${incomeClass(month.incomeSat)}`}
                  >
                    {formatBtc(month.incomeSat)}
                  </b>
                </span>
                {month.coinbaseSat > 0 ? (
                  <span className="tnum text-primary">
                    系统奖励 +{formatBtc(month.coinbaseSat)}
                  </span>
                ) : null}
                <span className="tnum">
                  扣款{' '}
                  <b
                    className={`font-medium ${expenseClass(month.expenseSat)}`}
                  >
                    {formatBtc(month.expenseSat)}
                  </b>
                </span>
              </div>
            </div>
          ))}
          <div className="bg-secondary/45 px-4 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[12px] font-medium">
                合计 · {totals.count} 笔
                {totals.coinbaseCount > 0
                  ? `（含奖励 ${totals.coinbaseCount} 笔）`
                  : ''}
              </span>
              <span
                className={`tnum text-[12px] font-medium ${netClass(
                  totals.netSat,
                )}`}
              >
                {formatSignedBtc(totals.netSat)}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
              <span className="tnum">
                转账到账{' '}
                <b className={`font-medium ${incomeClass(totals.incomeSat)}`}>
                  {formatBtc(totals.incomeSat)}
                </b>
              </span>
              {totals.coinbaseSat > 0 ? (
                <span className="tnum text-primary">
                  系统奖励 +{formatBtc(totals.coinbaseSat)}
                </span>
              ) : null}
              <span className="tnum">
                扣款{' '}
                <b className={`font-medium ${expenseClass(totals.expenseSat)}`}>
                  {formatBtc(totals.expenseSat)}
                </b>
              </span>
            </div>
          </div>
        </div>
      )}

      <p className="border-t border-dashed border-border/60 px-5 py-4 text-[11px] leading-5 text-muted-foreground">
        金额先按 <GlossaryTerm term="sat">聪</GlossaryTerm>{' '}
        汇总，再换算成 <GlossaryTerm term="btc">BTC</GlossaryTerm>（1 BTC = 1
        亿聪）。扣款是本地址实际被扣掉的金额，已含本地址付的
        <GlossaryTerm term="fee">手续费</GlossaryTerm>；自转的{' '}
        <GlossaryTerm term="change">找零</GlossaryTerm>
        会在到账和扣款两边同时出现。
        <GlossaryTerm term="coinbase">系统奖励</GlossaryTerm>
        是区块新发行的币，单独列示、不算转账收入；净额 = 转账到账 + 系统奖励 − 实际扣款。
      </p>
    </section>
  );
};

export default MonthlySummary;
