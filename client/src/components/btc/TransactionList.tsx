import { useState } from 'react';
import { UniversalLink } from '@lark-apaas/client-toolkit/components/UniversalLink';
import { ChevronDown, ExternalLink } from 'lucide-react';

import type { BtcTxItem } from '@shared/api.interface';
import { Button } from '@client/src/components/ui/button';
import {
  formatBlockTime,
  formatBtc,
  shortenMiddle,
} from '@client/src/utils/btc';
import {
  confirmationText,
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
import TransactionDetail from './TransactionDetail';
import TxInputTypes from './TxInputTypes';

interface TransactionListProps {
  txs: BtcTxItem[];
}

interface TransactionCardProps {
  tx: BtcTxItem;
}

const TransactionCard = ({ tx }: TransactionCardProps) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <li className="px-5 py-4 transition-colors hover:bg-secondary/40">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <DirectionBadge
              direction={tx.direction}
              isCoinbase={tx.isCoinbase}
            />
            <RbfBadge rbfSignaled={tx.rbfSignaled} />
            <span className="text-[11px] text-muted-foreground">
              {confirmationText(tx.confirmations)}
            </span>
          </div>
          <p className="tnum text-[11px] text-muted-foreground">
            {formatBlockTime(tx.blockTime)}
          </p>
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
            {txAmountLabel(tx)} BTC
          </p>
        </div>
      </div>

      <p className="mt-2.5 text-[12px] leading-6 text-foreground">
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

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <UniversalLink
          to={`https://mempool.space/tx/${tx.txid}`}
          className="tnum inline-flex items-center gap-1 text-[10px] text-primary underline-offset-4 hover:underline"
        >
          {shortenMiddle(tx.txid, 12, 8)}
          <ExternalLink className="size-3 shrink-0" />
        </UniversalLink>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={expanded}
          aria-label={`${expanded ? '收起' : '展开'}交易 ${shortenMiddle(tx.txid, 6, 4)} 明细`}
          className="h-7 gap-1 rounded-full px-2.5 text-[11px] text-primary"
          onClick={() => setExpanded((previous: boolean) => !previous)}
        >
          {expanded ? '收起明细' : '展开明细'}
          <ChevronDown
            className={cn(
              'size-3 transition-transform',
              expanded && 'rotate-180',
            )}
          />
        </Button>
      </div>

      {expanded ? (
        <div className="mt-3">
          <TransactionDetail tx={tx} />
        </div>
      ) : null}
    </li>
  );
};

const TransactionList = ({ txs }: TransactionListProps) => (
  <ul className="divide-y divide-border/60">
    {txs.map((tx: BtcTxItem) => (
      <TransactionCard key={tx.txid} tx={tx} />
    ))}
  </ul>
);

export default TransactionList;
