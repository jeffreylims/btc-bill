import { useState } from 'react';
import type { EthTxItem } from '@shared/api.interface';
import { UniversalLink } from '@lark-apaas/client-toolkit/components/UniversalLink';
import { ChevronDown, ExternalLink } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';

import { formatBlockTime, shortenMiddle } from '@client/src/utils/btc';
import { formatEth } from '@client/src/utils/eth';
import {
  describeEthTx,
  ethFeeOwnerText,
  ethTxAmountClass,
  ethTxAmountLabel,
  ethTxAmountText,
} from '@client/src/utils/eth-summary';
import { cn } from '@/lib/utils';

import DirectionBadge from '@client/src/components/btc/DirectionBadge';

import EthStatusBadge from './EthStatusBadge';
import EthTransactionDetail from './EthTransactionDetail';
import EthTransactionTable from './EthTransactionTable';

interface EthConfirmedTransactionsProps {
  txs: EthTxItem[];
}

const EthConfirmedTransactions = ({
  txs,
}: EthConfirmedTransactionsProps) => {
  const [expandedHash, setExpandedHash] = useState<string | null>(null);
  const failedCount = txs.filter((tx: EthTxItem) => tx.isError).length;

  return (
    <section className="surface-card overflow-hidden">
      <header className="flex flex-wrap items-end justify-between gap-2 border-b border-border/60 px-5 py-4">
        <div>
          <h2 className="text-[14px] font-semibold">逐笔明细</h2>
          <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
            按北京时间从新到旧；失败交易也列出来，但转账金额不记到账
          </p>
        </div>
        <span className="text-[11px] text-muted-foreground">
          {txs.length} 笔
          {failedCount > 0 ? ` · 失败 ${failedCount} 笔` : ''}
        </span>
      </header>

      <div className="hidden lg:block">
        <EthTransactionTable txs={txs} />
      </div>

      <div className="divide-y divide-border/60 lg:hidden">
        {txs.map((tx: EthTxItem) => {
          const isExpanded = expandedHash === tx.hash;
          return (
            <article
              key={tx.hash}
              className="space-y-2 px-5 py-4 transition-colors hover:bg-secondary/40"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <DirectionBadge
                    direction={tx.direction}
                    isCoinbase={false}
                    isSpecialInflow={tx.isSpecialInflow}
                  />
                  <EthStatusBadge isError={tx.isError} />
                </div>
                <span className="tnum text-[11px] text-muted-foreground">
                  {formatBlockTime(tx.blockTime)}
                </span>
              </div>

              <p className="text-[11px] leading-5 text-foreground">
                {describeEthTx(tx)}
              </p>

              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="tnum text-[10px] text-muted-foreground">
                  gas {formatEth(tx.gasFeeWei)} ETH · {ethFeeOwnerText(tx)}
                </span>
                <span className="text-right">
                  <span
                    className={cn(
                      'tnum block text-[14px] font-semibold',
                      ethTxAmountClass(tx),
                    )}
                  >
                    {ethTxAmountText(tx)} ETH
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {ethTxAmountLabel(tx)}
                  </span>
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <UniversalLink
                  to={`https://etherscan.io/tx/${tx.hash}`}
                  className="tnum inline-flex items-center gap-1 text-[11px] text-primary underline-offset-4 hover:underline"
                >
                  {shortenMiddle(tx.hash, 10, 8)}
                  <ExternalLink className="size-3 shrink-0" />
                </UniversalLink>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-expanded={isExpanded}
                  aria-label={`${isExpanded ? '收起' : '查看'}交易 ${shortenMiddle(tx.hash, 6, 4)} 详情`}
                  className="h-7 gap-1 px-2 text-[11px] text-primary"
                  onClick={() => {
                    setExpandedHash(isExpanded ? null : tx.hash);
                  }}
                >
                  {isExpanded ? '收起' : '详情'}
                  <ChevronDown
                    className={cn(
                      'size-3 transition-transform',
                      isExpanded && 'rotate-180',
                    )}
                  />
                </Button>
              </div>

              {isExpanded ? <EthTransactionDetail tx={tx} /> : null}
            </article>
          );
        })}
      </div>
    </section>
  );
};

export default EthConfirmedTransactions;
