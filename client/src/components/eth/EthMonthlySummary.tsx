import type {
  EthMonthlySummary as EthMonthlySummaryData,
  EthTxItem,
} from '@shared/api.interface';
import { formatMonthLabel } from '@client/src/utils/btc';
import { formatEth, formatSignedEth } from '@client/src/utils/eth';
import { getEthTotals } from '@client/src/utils/eth-summary';

import GlossaryTerm from '@client/src/components/btc/GlossaryTerm';

interface EthMonthlySummaryProps {
  summaries: EthMonthlySummaryData[];
  confirmedTxs: EthTxItem[];
}

const netClass = (netWei: string): string =>
  BigInt(netWei) > 0n
    ? 'text-status-income'
    : BigInt(netWei) < 0n
      ? 'text-status-expense'
      : 'text-muted-foreground';

const incomeClass = (wei: string): string =>
  BigInt(wei) > 0n ? 'text-status-income' : 'text-muted-foreground';

const expenseClass = (wei: string): string =>
  BigInt(wei) > 0n ? 'text-status-expense' : 'text-muted-foreground';

const EthMonthlySummary = ({
  summaries,
  confirmedTxs,
}: EthMonthlySummaryProps) => {
  const totals = getEthTotals(confirmedTxs);

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex flex-wrap items-end justify-between gap-2 border-b border-border px-4 py-3 md:px-5">
        <div>
          <h2 className="text-sm font-semibold">每月收付</h2>
          <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
            按北京时间归月，只算下面明细里这次拉到的普通交易
          </p>
        </div>
        <span className="text-[11px] text-muted-foreground">
          {summaries.length} 个月 · {confirmedTxs.length} 笔
        </span>
      </header>

      {summaries.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted-foreground">
          还没有交易，暂时算不出每月收付。
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="hidden w-full min-w-[580px] text-[13px] md:table">
            <thead>
              <tr className="border-b border-border bg-muted/70 text-[11px] text-muted-foreground">
                <th className="px-4 py-2.5 text-left font-medium md:px-5">
                  月份
                </th>
                <th className="px-3 py-2.5 text-right font-medium">笔数</th>
                <th className="px-3 py-2.5 text-right font-medium">
                  转账到账 (<GlossaryTerm term="eth">ETH</GlossaryTerm>)
                </th>
                <th className="px-3 py-2.5 text-right font-medium">
                  实际扣款 (<GlossaryTerm term="eth">ETH</GlossaryTerm>)
                </th>
                <th className="px-4 py-2.5 text-right font-medium md:px-5">
                  净额 (<GlossaryTerm term="eth">ETH</GlossaryTerm>)
                </th>
              </tr>
            </thead>
            <tbody>
              {summaries.map((month: EthMonthlySummaryData) => (
                <tr
                  key={month.month}
                  className="border-b border-border/70 transition-colors last:border-0 hover:bg-accent/60"
                >
                  <td className="px-4 py-3 font-medium md:px-5">
                    {formatMonthLabel(month.month)}
                  </td>
                  <td className="tnum px-3 py-3 text-right text-muted-foreground">
                    {month.txCount}
                    {month.failedCount > 0 ? (
                      <span className="mt-0.5 block text-[10px] font-normal">
                        另有失败 {month.failedCount} 笔
                      </span>
                    ) : null}
                  </td>
                  <td
                    className={`tnum px-3 py-3 text-right ${incomeClass(
                      month.incomeWei,
                    )}`}
                  >
                    {formatEth(month.incomeWei)}
                  </td>
                  <td
                    className={`tnum px-3 py-3 text-right ${expenseClass(
                      month.expenseWei,
                    )}`}
                  >
                    {formatEth(month.expenseWei)}
                  </td>
                  <td
                    className={`tnum px-4 py-3 text-right font-medium md:px-5 ${netClass(
                      month.netWei,
                    )}`}
                  >
                    {formatSignedEth(month.netWei)}
                  </td>
                </tr>
              ))}
              <tr className="border-t border-border bg-muted/50 text-[12px] font-medium">
                <td className="px-4 py-3 md:px-5">合计</td>
                <td className="tnum px-3 py-3 text-right">
                  {totals.successCount}
                  {totals.failedCount > 0 ? (
                    <span className="mt-0.5 block text-[10px] font-normal">
                      另有失败 {totals.failedCount} 笔
                    </span>
                  ) : null}
                </td>
                <td
                  className={`tnum px-3 py-3 text-right ${incomeClass(
                    totals.incomeWei.toString(),
                  )}`}
                >
                  {formatEth(totals.incomeWei.toString())}
                </td>
                <td
                  className={`tnum px-3 py-3 text-right ${expenseClass(
                    totals.expenseWei.toString(),
                  )}`}
                >
                  {formatEth(totals.expenseWei.toString())}
                </td>
                <td
                  className={`tnum px-4 py-3 text-right md:px-5 ${netClass(
                    totals.netWei.toString(),
                  )}`}
                >
                  {formatSignedEth(totals.netWei.toString())}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {summaries.length === 0 ? null : (
        <div className="divide-y divide-border md:hidden">
          {summaries.map((month: EthMonthlySummaryData) => (
            <div key={month.month} className="px-4 py-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-medium">
                  {formatMonthLabel(month.month)}
                </span>
                <span
                  className={`tnum text-[13px] font-medium ${netClass(
                    month.netWei,
                  )}`}
                >
                  {formatSignedEth(month.netWei)}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                <span className="tnum">
                  {month.txCount} 笔
                  {month.failedCount > 0
                    ? `（另有失败 ${month.failedCount} 笔）`
                    : ''}
                </span>
                <span className="tnum">
                  到账{' '}
                  <b
                    className={`font-medium ${incomeClass(month.incomeWei)}`}
                  >
                    {formatEth(month.incomeWei)}
                  </b>
                </span>
                <span className="tnum">
                  扣款{' '}
                  <b
                    className={`font-medium ${expenseClass(month.expenseWei)}`}
                  >
                    {formatEth(month.expenseWei)}
                  </b>
                </span>
              </div>
            </div>
          ))}
          <div className="bg-muted/50 px-4 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[12px] font-medium">
                合计 · {totals.successCount} 笔
                {totals.failedCount > 0
                  ? `（另有失败 ${totals.failedCount} 笔）`
                  : ''}
              </span>
              <span
                className={`tnum text-[12px] font-medium ${netClass(
                  totals.netWei.toString(),
                )}`}
              >
                {formatSignedEth(totals.netWei.toString())}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
              <span className="tnum">
                到账{' '}
                <b
                  className={`font-medium ${incomeClass(
                    totals.incomeWei.toString(),
                  )}`}
                >
                  {formatEth(totals.incomeWei.toString())}
                </b>
              </span>
              <span className="tnum">
                扣款{' '}
                <b
                  className={`font-medium ${expenseClass(
                    totals.expenseWei.toString(),
                  )}`}
                >
                  {formatEth(totals.expenseWei.toString())}
                </b>
              </span>
            </div>
          </div>
        </div>
      )}

      <p className="border-t border-dashed border-border px-4 py-3 text-[11px] leading-5 text-muted-foreground md:px-5">
        金额先按 <GlossaryTerm term="wei">wei</GlossaryTerm> 汇总，再换算成{' '}
        <GlossaryTerm term="eth">ETH</GlossaryTerm>。扣款是本地址实际被扣掉的金额，
        已含本地址付的 <GlossaryTerm term="gas">gas</GlossaryTerm>；失败交易的转账金额不计入到账，
        但发送方实际支付的 gas 仍计入扣款。净额 = 转账到账 − 实际扣款。
      </p>
    </section>
  );
};

export default EthMonthlySummary;
