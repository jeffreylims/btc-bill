import { useMemo } from 'react';
import { Download } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@client/src/components/ui/button';
import CopyButton from '@client/src/components/btc/CopyButton';
import type { BtcAddressBill, BtcTxItem } from '@shared/api.interface';
import { BTC_ADDRESS_TYPE_LABELS } from '@shared/api.interface';
import {
  formatBlockTime,
  formatBtc,
  formatGeneratedAt,
  formatMonthLabel,
  formatSignedBtc,
  shortenMiddle,
} from '@client/src/utils/btc';
import {
  buildBillText,
  downloadBillCsv,
  getConfirmedTotals,
} from '@client/src/utils/bill-document';
import {
  confirmationText,
  describeInputTypes,
  describeTx,
  feeOwnerText,
  formatTxAmount,
  txAmountClass,
  txDirectionLabel,
} from '@client/src/utils/tx-summary';
import { cn } from '@/lib/utils';

interface BillDocumentPanelProps {
  bill: BtcAddressBill;
}

const netClass = (sat: number): string =>
  sat > 0
    ? 'text-status-income'
    : sat < 0
      ? 'text-status-expense'
      : 'text-muted-foreground';

const BillDocumentPanel = ({ bill }: BillDocumentPanelProps) => {
  const billText = useMemo(() => buildBillText(bill), [bill]);
  const totals = getConfirmedTotals(bill.confirmedTxs);

  const handleExport = (): void => {
    downloadBillCsv(bill);
    toast.success('账单 CSV 已导出');
  };

  return (
    <div className="surface-float flex max-h-[70vh] flex-col overflow-hidden">
      <div className="border-b border-dashed border-border/60 px-5 pb-4 pt-5">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-primary">
          BTC 链上账单
        </p>
        <p className="tnum mt-1.5 break-all text-[12px] font-medium leading-5 text-foreground">
          {bill.address}
        </p>
        <p className="mt-1 text-[10px] leading-5 text-muted-foreground">
          {BTC_ADDRESS_TYPE_LABELS[bill.addressType]} · 生成于{' '}
          {formatGeneratedAt(bill.generatedAt)}（北京时间）
        </p>
        <p className="text-[10px] leading-5 text-muted-foreground">
          数据来自公开区块链浏览器
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <p className="text-[12px] font-semibold tracking-[-0.01em] text-foreground">
          一、每月收付（只算已确认）
        </p>
        {bill.monthlySummaries.length === 0 ? (
          <p className="mt-2 text-[10px] text-muted-foreground">
            暂无已确认交易。
          </p>
        ) : (
          <>
            <div className="mt-1 divide-y divide-dashed divide-border/60">
              {bill.monthlySummaries.map((month) => (
                <div key={month.month} className="py-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11px] font-medium">
                      {formatMonthLabel(month.month)}
                    </span>
                    <span
                      className={cn(
                        'tnum text-[11px] font-medium',
                        netClass(month.netSat),
                      )}
                    >
                      {formatSignedBtc(month.netSat)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-baseline justify-between gap-2 text-[10px] text-muted-foreground">
                    <span className="tnum">
                      {month.txCount} 笔 · 转账到账{' '}
                      {formatBtc(month.incomeSat)}
                      {month.coinbaseCount > 0
                        ? ` · 含奖励 ${month.coinbaseCount} 笔`
                        : ''}
                      {month.coinbaseSat > 0
                        ? ` · 系统奖励 ${formatBtc(month.coinbaseSat)}`
                        : ''}
                    </span>
                    <span className="tnum">
                      扣款 {formatBtc(month.expenseSat)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-1 border-t border-dashed border-border/60 pt-1.5">
              <div className="flex items-baseline justify-between gap-2 text-[11px] font-medium">
                <span>合计 · {totals.count} 笔</span>
                <span className={cn('tnum', netClass(totals.netSat))}>
                  {formatSignedBtc(totals.netSat)}
                </span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-between gap-2 text-[10px] text-muted-foreground">
                <span className="tnum">
                  转账到账 {formatBtc(totals.incomeSat)}
                  {totals.coinbaseSat > 0
                    ? ` · 系统奖励 ${formatBtc(totals.coinbaseSat)}`
                    : ''}
                </span>
                <span className="tnum">
                  扣款 {formatBtc(totals.expenseSat)}
                </span>
              </div>
            </div>
          </>
        )}

        <p className="mt-4 text-[12px] font-semibold tracking-[-0.01em] text-foreground">
          二、逐笔明细（已确认）
        </p>
        {bill.confirmedTxs.length === 0 ? (
          <p className="mt-2 text-[10px] text-muted-foreground">
            暂无已确认交易。
          </p>
        ) : (
          <div className="mt-1">
            {bill.confirmedTxs.map((tx: BtcTxItem) => (
              <div
                key={tx.txid}
                className="border-b border-dashed border-border/60 py-2 last:border-0"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[10px] text-muted-foreground">
                    {formatBlockTime(tx.blockTime)} · {txDirectionLabel(tx)}
                  </span>
                  <span
                    className={cn(
                      'tnum shrink-0 text-[10px] font-medium',
                      txAmountClass(tx.direction),
                    )}
                  >
                    {formatTxAmount(tx)} BTC
                  </span>
                </div>
                <p className="tnum mt-0.5 flex flex-wrap gap-x-2 text-[10px] text-muted-foreground">
                  <span>{shortenMiddle(tx.txid, 14, 10)}</span>
                  <span>
                    手续费 {formatBtc(tx.feeSat)} · {feeOwnerText(tx)}
                  </span>
                  <span>{confirmationText(tx.confirmations)}</span>
                  <span className="w-full">
                    资金来源 {describeInputTypes(tx.inputAddresses)}
                  </span>
                </p>
                {tx.isCoinbase || tx.rbfSignaled ? (
                  <p className="mt-1 text-[10px] leading-5 text-primary">
                    {describeTx(tx, false)}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}

        {bill.pendingTxs.length > 0 ? (
          <>
            <p className="mt-4 text-[12px] font-semibold tracking-[-0.01em] text-foreground">
              三、还没确认的交易（没算进账单）
            </p>
            <div className="mt-1">
              {bill.pendingTxs.map((tx: BtcTxItem) => (
                <div
                  key={tx.txid}
                  className="border-b border-dashed border-border/60 py-2 last:border-0"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[10px] text-muted-foreground">
                      还没上链 · {txDirectionLabel(tx)}
                    </span>
                    <span
                      className={cn(
                        'tnum shrink-0 text-[10px] font-medium',
                        txAmountClass(tx.direction),
                      )}
                    >
                      {formatTxAmount(tx)} BTC
                    </span>
                  </div>
                  <p className="tnum mt-0.5 flex flex-wrap gap-x-2 text-[10px] text-muted-foreground">
                    <span>{shortenMiddle(tx.txid, 14, 10)}</span>
                    <span>
                      手续费 {formatBtc(tx.feeSat)} · {feeOwnerText(tx)}
                    </span>
                    <span>{confirmationText(tx.confirmations)}</span>
                    <span className="w-full">
                      资金来源 {describeInputTypes(tx.inputAddresses)}
                    </span>
                  </p>
                  {tx.isCoinbase || tx.rbfSignaled ? (
                    <p className="mt-1 text-[10px] leading-5 text-status-pending">
                      {describeTx(tx, false)}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </>
        ) : null}

        <p className="mt-4 border-t border-dashed border-border/60 pt-3 text-[10px] leading-5 text-muted-foreground">
          以上是公开接口返回的最近一批链上记录，不是完整历史；只客观整理已经发生的事实，不做身份定性，也不构成投资建议。
        </p>
      </div>

      <div className="flex gap-2 border-t border-border/60 px-4 py-3">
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
          className="flex-1 rounded-full"
        >
          <Download className="size-4" />
          导出 CSV
        </Button>
      </div>
    </div>
  );
};

export default BillDocumentPanel;
