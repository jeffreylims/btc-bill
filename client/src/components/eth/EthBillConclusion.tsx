import { ArrowDownLeft, ArrowUpRight, Clock } from 'lucide-react';

import type { EthAddressBill } from '@shared/api.interface';
import { formatBlockTime } from '@client/src/utils/btc';
import { formatEth } from '@client/src/utils/eth';
import {
  describeEthTx,
  ethTxAmountClass,
  ethTxAmountLabel,
  ethTxAmountText,
  getEthTotals,
} from '@client/src/utils/eth-summary';
import { cn } from '@/lib/utils';

import DirectionBadge from '@client/src/components/btc/DirectionBadge';
import GlossaryTerm from '@client/src/components/btc/GlossaryTerm';

import EthStatusBadge from './EthStatusBadge';

interface EthBillConclusionProps {
  bill: EthAddressBill;
}

const EthBillConclusion = ({ bill }: EthBillConclusionProps) => {
  const totals = getEthTotals(bill.confirmedTxs);
  const latest = bill.confirmedTxs[0] ?? null;
  const hasSelf = bill.confirmedTxs.some(
    (tx) => tx.direction === 'self' && !tx.isError,
  );

  return (
    <section
      className="rounded-lg border border-border bg-card p-5 md:p-6"
      data-ai-section-type="card-stat"
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-8">
        <div>
          <div className="flex flex-wrap items-baseline gap-2">
            <h2 className="text-[11px] font-medium tracking-wide text-muted-foreground">
              <GlossaryTerm term="balance">地址余额</GlossaryTerm>
            </h2>
            <span className="text-[10px] text-muted-foreground">
              来自 Routescan 全量余额接口
            </span>
          </div>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
            <span className="tnum text-[28px] font-semibold leading-none text-foreground md:text-[32px]">
              {formatEth(bill.balanceWei)}
            </span>
            <span className="text-[13px] font-medium text-muted-foreground">
              <GlossaryTerm term="eth">ETH</GlossaryTerm>
            </span>
          </p>
          <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
            这是地址当前的全量余额，不是把本批交易相加得到的。
          </p>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0 rounded-md border border-border bg-background/60 p-3">
              <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <ArrowDownLeft className="size-3.5 text-status-income" />
                <GlossaryTerm term="batch">本批</GlossaryTerm>转账到账
              </p>
              <p className="tnum mt-1.5 break-all text-[16px] font-semibold text-status-income sm:text-[17px]">
                +{formatEth(totals.incomeWei.toString())}
              </p>
              <p className="mt-1 text-[10px] text-muted-foreground">
                {totals.successCount} 笔成功交易
                {totals.failedCount > 0
                  ? `，另有 ${totals.failedCount} 笔失败交易`
                  : ''}
              </p>
              {totals.specialInflowWei > 0n ? (
                <p className="tnum mt-1 text-[10px] text-primary">
                  另有特殊转入 +{formatEth(totals.specialInflowWei.toString())}
                  （{totals.specialInflowCount} 笔，单独列示）
                </p>
              ) : null}
            </div>
            <div className="min-w-0 rounded-md border border-border bg-background/60 p-3">
              <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <ArrowUpRight className="size-3.5 text-status-expense" />
                <GlossaryTerm term="batch">本批</GlossaryTerm>扣款
              </p>
              <p
                className={cn(
                  'tnum mt-1.5 break-all text-[16px] font-semibold sm:text-[17px]',
                  totals.expenseWei > 0n
                    ? 'text-status-expense'
                    : 'text-muted-foreground',
                )}
              >
                {totals.expenseWei > 0n
                  ? `-${formatEth(totals.expenseWei.toString())}`
                  : formatEth('0')}
              </p>
              <p className="mt-1 text-[10px] text-muted-foreground">
                含本地址支付的 <GlossaryTerm term="gas">gas</GlossaryTerm>
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-md border border-border bg-background/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-medium tracking-wide text-muted-foreground">
              最近一笔
            </p>
            {latest ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <DirectionBadge
                  direction={latest.direction}
                  isCoinbase={false}
                  isSpecialInflow={latest.isSpecialInflow}
                />
                <EthStatusBadge isError={latest.isError} />
              </div>
            ) : null}
          </div>

          {latest ? (
            <>
              <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span
                  className={cn(
                    'tnum text-[22px] font-semibold leading-none',
                    ethTxAmountClass(latest),
                  )}
                >
                  {ethTxAmountText(latest)}
                </span>
                <span className="text-[11px] font-medium text-muted-foreground">
                  ETH
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                {ethTxAmountLabel(latest)} · {formatBlockTime(latest.blockTime)}
              </p>
              <p className="mt-3 text-[12px] leading-5 text-foreground">
                {describeEthTx(latest)}
              </p>
            </>
          ) : (
            <div className="mt-4 flex items-start gap-2 text-[12px] leading-5 text-muted-foreground">
              <Clock className="mt-0.5 size-4 shrink-0" />
              <p>这个地址还没有普通 ETH 转账，暂时没有“最近一笔”可以看。</p>
            </div>
          )}
        </div>
      </div>

      <p className="mt-5 border-t border-border pt-3 text-[11px] leading-5 text-muted-foreground">
        口径：余额是全量数据；本批到账/扣款、月度汇总和逐笔明细，只算这次拉到的{' '}
        <span className="tnum">{bill.txCount}</span> 笔普通交易。收入只算他人普通转入；
        自转本金单列，不重复计入收支；特殊转入单独列示。失败交易不记转账到账，
        但本地址实际支付的 <GlossaryTerm term="gas">gas</GlossaryTerm>{' '}
        仍计入扣款。
        {hasSelf ? ' 自转只体现 gas 支出，本金不计入到账和扣款。' : ''}
      </p>
    </section>
  );
};

export default EthBillConclusion;
