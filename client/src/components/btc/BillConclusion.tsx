import { ArrowDownLeft, ArrowUpRight, Clock } from 'lucide-react';

import type { BtcAddressBill } from '@shared/api.interface';
import {
  formatBlockTime,
  formatBtc,
  formatFiat,
} from '@client/src/utils/btc';
import { getConfirmedTotals } from '@client/src/utils/bill-document';
import {
  describeTx,
  formatTxAmount,
  txAmountClass,
  txAmountLabel,
} from '@client/src/utils/tx-summary';
import { cn } from '@/lib/utils';

import ConfirmedBadge from './ConfirmedBadge';
import DirectionBadge from './DirectionBadge';
import GlossaryTerm from './GlossaryTerm';
import RbfBadge from './RbfBadge';

interface BillConclusionProps {
  bill: BtcAddressBill;
}

const BillConclusion = ({ bill }: BillConclusionProps) => {
  const totals = getConfirmedTotals(bill.confirmedTxs);
  const latest = bill.pendingTxs[0] ?? bill.confirmedTxs[0] ?? null;
  const pendingCount = bill.pendingTxs.length;
  const hasSelf = bill.confirmedTxs.some(
    (tx) => tx.direction === 'self',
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
              来自链上全量统计
            </span>
          </div>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
            <span className="tnum text-[28px] font-semibold leading-none text-foreground md:text-[32px]">
              {formatBtc(bill.balanceSat)}
            </span>
            <span className="text-[13px] font-medium text-muted-foreground">
              BTC
            </span>
          </p>
          <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
            由 <span className="tnum">{bill.chainStats.utxoCount}</span> 个{' '}
            <GlossaryTerm term="utxo">UTXO</GlossaryTerm>{' '}
            组成，也就是还没花掉的收款
          </p>

          {bill.fiatValuation ? (
            <p className="mt-2 flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-[11px] leading-5 text-muted-foreground">
              <span>参考估值</span>
              <span className="tnum font-medium text-foreground">
                {formatFiat(bill.fiatValuation.usd, 'USD')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tnum font-medium text-foreground">
                {formatFiat(bill.fiatValuation.cny, 'CNY')}
              </span>
              <span className="text-[10px]">
                仅供参考，价格随行情波动
              </span>
            </p>
          ) : null}

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0 rounded-md border border-border bg-background/60 p-3">
              <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <ArrowDownLeft className="size-3.5 text-status-income" />
                <GlossaryTerm term="batch">本批</GlossaryTerm>转账到账
              </p>
              <p className="tnum mt-1.5 break-all text-[16px] font-semibold text-status-income sm:text-[17px]">
                +{formatBtc(totals.incomeSat)}
              </p>
              <p className="mt-1 text-[10px] text-muted-foreground">
                {totals.count} 笔已确认交易
                {totals.coinbaseCount > 0
                  ? `，其中系统奖励 ${totals.coinbaseCount} 笔`
                  : ''}
              </p>
              {totals.coinbaseSat > 0 ? (
                <p className="tnum mt-1 text-[10px] leading-4 text-primary">
                  另有奖励 +{formatBtc(totals.coinbaseSat)} BTC（非转账）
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
                  totals.expenseSat > 0
                    ? 'text-status-expense'
                    : 'text-muted-foreground',
                )}
              >
                {totals.expenseSat > 0
                  ? `-${formatBtc(totals.expenseSat)}`
                  : formatBtc(0)}
              </p>
              <p className="mt-1 text-[10px] text-muted-foreground">
                含本地址支付的手续费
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
                  isCoinbase={latest.isCoinbase}
                />
                <RbfBadge rbfSignaled={latest.rbfSignaled} />
                <ConfirmedBadge confirmed={latest.confirmed} />
              </div>
            ) : null}
          </div>

          {latest ? (
            <>
              <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span
                  className={cn(
                    'tnum text-[22px] font-semibold leading-none',
                    txAmountClass(latest.direction),
                  )}
                >
                  {formatTxAmount(latest)}
                </span>
                <span className="text-[11px] font-medium text-muted-foreground">
                  BTC
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                {txAmountLabel(latest, latest.confirmed)} ·{' '}
                {latest.confirmed
                  ? formatBlockTime(latest.blockTime)
                  : '还没上链，等矿工打包'}
              </p>
              <p className="mt-3 text-[12px] leading-5 text-foreground">
                {describeTx(latest, latest.confirmed)}
              </p>
            </>
          ) : (
            <div className="mt-4 flex items-start gap-2 text-[12px] leading-5 text-muted-foreground">
              <Clock className="mt-0.5 size-4 shrink-0" />
              <p>这个地址还没有链上转账，暂时没有“最近一笔”可以看。</p>
            </div>
          )}

          {pendingCount > 0 ? (
            <p className="mt-3 border-t border-dashed border-border pt-2.5 text-[11px] leading-5 text-status-pending">
              还有 <span className="tnum font-medium">{pendingCount}</span>{' '}
              笔在排队，没算进下面的账单。
            </p>
          ) : null}
        </div>
      </div>

      <p className="mt-5 border-t border-border pt-3 text-[11px] leading-5 text-muted-foreground">
        口径：余额和 UTXO 是地址全量统计；
        <GlossaryTerm term="batch">本批</GlossaryTerm>
        转账到账/扣款、月度汇总和逐笔明细，只算这次拉到的{' '}
        <span className="tnum">{totals.count}</span> 笔已确认交易
        {pendingCount > 0 ? (
          <span>
            （另有 <span className="tnum">{pendingCount}</span> 笔待打包）
          </span>
        ) : null}
        。公开接口只返回最近一批记录，不一定是完整历史。
        {totals.coinbaseSat > 0
          ? ' 系统奖励是区块新发行的币，单独列示，不算他人转账收入；月度净额会把奖励加进来。'
          : ''}
        {hasSelf
          ? ' 本批有自转，找零会同时计入到账和扣款，两边看起来都会变大，不是新增资金。'
          : ''}
      </p>
    </section>
  );
};

export default BillConclusion;
