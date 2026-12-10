import { useMemo } from 'react';
import { Download } from 'lucide-react';
import { toast } from 'sonner';

import type { EthAddressBill, EthTxItem } from '@shared/api.interface';
import { Button } from '@client/src/components/ui/button';
import CopyButton from '@client/src/components/btc/CopyButton';
import {
  formatBlockTime,
  formatGeneratedAt,
  formatMonthLabel,
  shortenMiddle,
} from '@client/src/utils/btc';
import { formatEth, formatSignedEth } from '@client/src/utils/eth';
import {
  buildEthBillText,
  downloadEthBillCsv,
} from '@client/src/utils/eth-bill-document';
import {
  describeEthTx,
  ethConfirmationText,
  ethFeeOwnerText,
  ethTxAmountText,
  getEthTotals,
} from '@client/src/utils/eth-summary';
import { cn } from '@/lib/utils';

import EthStatusBadge from './EthStatusBadge';

interface EthBillDocumentPanelProps {
  bill: EthAddressBill;
}

const netClass = (netWei: string): string =>
  BigInt(netWei) > 0n
    ? 'text-status-income'
    : BigInt(netWei) < 0n
      ? 'text-status-expense'
      : 'text-muted-foreground';

const amountOrDash = (wei: string): string =>
  BigInt(wei) === 0n ? '—' : formatEth(wei);

const EthBillDocumentPanel = ({ bill }: EthBillDocumentPanelProps) => {
  const billText = useMemo(() => buildEthBillText(bill), [bill]);
  const totals = getEthTotals(bill.confirmedTxs);

  const handleExport = (): void => {
    downloadEthBillCsv(bill);
    toast.success('账单 CSV 已导出');
  };

  return (
    <div className="receipt-edge flex max-h-[70vh] flex-col overflow-hidden rounded-lg border border-border bg-card shadow-md">
      <div className="border-b border-dashed border-border px-5 pb-4 pt-5">
        <p className="text-[10px] font-semibold tracking-[0.18em] text-primary">
          ETH 链上账单
        </p>
        <p className="tnum mt-1.5 break-all text-[12px] font-medium leading-5 text-foreground">
          {bill.address}
        </p>
        <p className="mt-1 text-[10px] leading-5 text-muted-foreground">
          生成于 {formatGeneratedAt(bill.generatedAt)}（北京时间）
        </p>
        <p className="text-[10px] leading-5 text-muted-foreground">
          数据来自 {bill.dataSourceName} 公开接口
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <p className="text-[11px] font-semibold text-foreground">
          一、每月收付（按北京时间归月）
        </p>
        {bill.monthlySummaries.length === 0 ? (
          <p className="mt-2 text-[10px] text-muted-foreground">暂无交易。</p>
        ) : (
          <>
            <div className="mt-1 divide-y divide-dashed divide-border/70">
              {bill.monthlySummaries.map((month) => (
                <div key={month.month} className="py-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11px] font-medium">
                      {formatMonthLabel(month.month)}
                    </span>
                    <span
                      className={cn(
                        'tnum text-[11px] font-medium',
                        netClass(month.netWei),
                      )}
                    >
                      {formatSignedEth(month.netWei)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-baseline justify-between gap-2 text-[10px] text-muted-foreground">
                    <span className="tnum">
                      {month.txCount} 笔成功
                      {month.failedCount > 0
                        ? ` · 失败 ${month.failedCount} 笔`
                        : ''}{' '}
                      · 收入 {formatEth(month.incomeWei)}
                    </span>
                    <span className="tnum">
                      支出 {formatEth(month.expenseWei)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-baseline justify-between gap-2 text-[10px] text-muted-foreground">
                    <span className="tnum">
                      特殊转入 {amountOrDash(month.specialInflowWei)}
                      {month.specialInflowCount > 0
                        ? `（${month.specialInflowCount} 笔）`
                        : ''}
                      {' · '}自转 {amountOrDash(month.selfWei)}
                    </span>
                    <span className="tnum">
                      gas {amountOrDash(month.gasFeeWei)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-1 border-t border-dashed border-border pt-1.5">
              <div className="flex items-baseline justify-between gap-2 text-[11px] font-medium">
                <span>
                  合计 · {totals.successCount} 笔
                  {totals.failedCount > 0
                    ? `（失败 ${totals.failedCount} 笔）`
                    : ''}
                </span>
                <span className={cn('tnum', netClass(totals.netWei.toString()))}>
                  {formatSignedEth(totals.netWei.toString())}
                </span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-between gap-2 text-[10px] text-muted-foreground">
                <span className="tnum">
                  收入 {formatEth(totals.incomeWei.toString())}
                </span>
                <span className="tnum">
                  支出 {formatEth(totals.expenseWei.toString())}
                </span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-between gap-2 text-[10px] text-muted-foreground">
                <span className="tnum">
                  特殊转入 {amountOrDash(totals.specialInflowWei.toString())}
                  {totals.specialInflowCount > 0
                    ? `（${totals.specialInflowCount} 笔）`
                    : ''}
                  {' · '}自转 {amountOrDash(totals.selfWei.toString())}
                </span>
                <span className="tnum">
                  gas {amountOrDash(totals.gasFeeWei.toString())}
                </span>
              </div>
            </div>
          </>
        )}

        <p className="mt-4 text-[11px] font-semibold text-foreground">
          二、逐笔明细
        </p>
        {bill.confirmedTxs.length === 0 ? (
          <p className="mt-2 text-[10px] text-muted-foreground">
            暂无普通 ETH 交易。
          </p>
        ) : (
          <div className="mt-1">
            {bill.confirmedTxs.map((tx: EthTxItem) => (
              <div
                key={tx.hash}
                className="border-b border-dashed border-border/70 py-2 last:border-0"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                    {formatBlockTime(tx.blockTime)}
                    <EthStatusBadge isError={tx.isError} />
                  </span>
                  <span className="tnum shrink-0 text-[10px] font-medium">
                    {ethTxAmountText(tx)} ETH
                  </span>
                </div>
                <p className="tnum mt-0.5 flex flex-wrap gap-x-2 text-[10px] text-muted-foreground">
                  <span>{shortenMiddle(tx.hash, 14, 10)}</span>
                  <span>
                    gas {formatEth(tx.gasFeeWei)} · {ethFeeOwnerText(tx)}
                  </span>
                  <span>{ethConfirmationText(tx.confirmations)}</span>
                </p>
                {tx.isError ? (
                  <p className="mt-1 text-[10px] leading-5 text-destructive">
                    {describeEthTx(tx)}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}

        <p className="mt-4 border-t border-dashed border-border pt-3 text-[10px] leading-5 text-muted-foreground">
          以上是公开接口返回的最近一批普通交易，不是完整历史；不含 ERC-20
          代币与合约内部转账。只客观整理已经发生的事实，不构成风险判断或投资建议。
        </p>
      </div>

      <div className="flex gap-2 border-t border-border px-4 py-3">
        <CopyButton
          value={billText}
          label="复制账单文本"
          variant="default"
          className="flex-1"
        />
        <Button
          type="button"
          variant="secondary"
          onClick={handleExport}
          className="flex-1"
        >
          <Download className="size-4" />
          导出 CSV
        </Button>
      </div>
    </div>
  );
};

export default EthBillDocumentPanel;
