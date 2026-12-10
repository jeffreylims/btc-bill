import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { UniversalLink } from '@lark-apaas/client-toolkit/components/UniversalLink';

import { Badge } from '@client/src/components/ui/badge';
import type { BtcTxItem } from '@shared/api.interface';
import {
  formatBtc,
  formatMempoolAge,
  isMempoolStale,
  shortenMiddle,
} from '@client/src/utils/btc';
import {
  describeTx,
  feeOwnerText,
  formatTxAmount,
  txAmountClass,
  txAmountLabel,
} from '@client/src/utils/tx-summary';
import { cn } from '@/lib/utils';

import DirectionBadge from './DirectionBadge';
import GlossaryTerm from './GlossaryTerm';
import RbfBadge from './RbfBadge';
import TxInputTypes from './TxInputTypes';

interface PendingTransactionsProps {
  txs: BtcTxItem[];
}

const PendingTransactions = ({ txs }: PendingTransactionsProps) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const hasSeenAt = txs.some(
    (tx: BtcTxItem) => tx.mempoolSeenAt !== null,
  );
  const hasRbf = txs.some((tx: BtcTxItem) => tx.rbfSignaled);

  useEffect(() => {
    if (!hasSeenAt) {
      return;
    }
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => {
      window.clearInterval(timer);
    };
  }, [hasSeenAt]);

  if (txs.length === 0) {
    return null;
  }

  return (
    <section className="surface-card overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-status-pending-soft/50 px-5 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <Clock className="size-4 text-status-pending" />
          <h2 className="text-[14px] font-semibold tracking-[-0.01em]">
            还没确认的交易
          </h2>
          <Badge
            variant="outline"
            className="tnum rounded-full border-transparent bg-card px-2 py-0.5 text-[11px] text-status-pending"
          >
            {txs.length} 笔
          </Badge>
        </div>
        <span className="text-[11px] leading-5 text-muted-foreground">
          先别当成已到账或已扣款，没算进账单 · 每 45 秒自动检查
        </span>
      </header>

      <p className="border-b border-border/60 px-5 py-3 text-[11px] leading-5 text-muted-foreground">
        交易已经广播出去，但还没进区块，会先待在{' '}
        <GlossaryTerm term="mempool">待打包池</GlossaryTerm> 里等矿工打包。
        {hasRbf ? (
          <span>
            {' '}
            带“可被替换”标记的交易还允许用更高手续费{' '}
            <GlossaryTerm term="rbf">RBF</GlossaryTerm>{' '}
            替换，确认前不要当成最终结果。
          </span>
        ) : null}
        <span className="block">
          公开接口不会标出交易是否已被替换或丢弃；这里只显示当前仍在待打包池里的记录。
        </span>
      </p>

      <ul className="divide-y divide-border/60">
        {txs.map((tx: BtcTxItem) => (
          <li
            key={tx.txid}
            className="px-5 py-4 transition-colors hover:bg-secondary/40"
          >
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <DirectionBadge
                    direction={tx.direction}
                    isCoinbase={tx.isCoinbase}
                  />
                  <RbfBadge rbfSignaled={tx.rbfSignaled} />
                </div>
                <p className="text-[10px] text-muted-foreground">
                  还没上链，等矿工打包
                  {tx.mempoolSeenAt !== null
                    ? ` · 已在待打包池 ${formatMempoolAge(tx.mempoolSeenAt, nowMs)}`
                    : ''}
                </p>
                {isMempoolStale(tx.mempoolSeenAt, nowMs) ? (
                  <p className="text-[10px] font-medium leading-5 text-status-pending">
                    手续费给低了，矿工不愿打包，提高手续费或等。
                  </p>
                ) : null}
              </div>
              <div className="shrink-0 text-right">
                <p
                  className={cn(
                    'tnum text-[16px] font-semibold leading-tight',
                    txAmountClass(tx.direction),
                  )}
                >
                  {formatTxAmount(tx)}
                </p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">
                  {txAmountLabel(tx, false)} BTC
                </p>
              </div>
            </div>

            <p className="mt-2.5 text-[11px] leading-5 text-muted-foreground">
              {describeTx(tx, false)}
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] text-muted-foreground">
              <span className="tnum">
                <GlossaryTerm term="fee">手续费</GlossaryTerm>{' '}
                {formatBtc(tx.feeSat)} BTC · {feeOwnerText(tx)}
              </span>
              <span className="inline-flex flex-wrap items-center gap-1">
                <GlossaryTerm term="inputs">资金来源</GlossaryTerm>
                <TxInputTypes inputs={tx.inputAddresses} />
              </span>
            </div>

            <UniversalLink
              to={`https://mempool.space/tx/${tx.txid}`}
              className="tnum mt-2 inline-block text-[10px] text-primary underline-offset-4 hover:underline"
            >
              {shortenMiddle(tx.txid, 12, 8)}
            </UniversalLink>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default PendingTransactions;
