import { useMemo, useState } from 'react';
import type { BtcTxItem } from '@shared/api.interface';

import { Button } from '@client/src/components/ui/button';
import { formatMonthKey } from '@client/src/utils/btc';

import TransactionFilters from './TransactionFilters';
import type {
  DirectionFilter,
  TxSortKey,
} from './TransactionFilters';
import TransactionList from './TransactionList';
import TransactionTable from './TransactionTable';

interface ConfirmedTransactionsProps {
  txs: BtcTxItem[];
}

const ConfirmedTransactions = ({ txs }: ConfirmedTransactionsProps) => {
  const [direction, setDirection] = useState<DirectionFilter>('all');
  const [month, setMonth] = useState<string>('all');
  const [sort, setSort] = useState<TxSortKey>('time-desc');

  const months = useMemo(() => {
    const keys = txs
      .map((tx: BtcTxItem) => formatMonthKey(tx.blockTime))
      .filter((key: string | null): key is string => key !== null);
    return Array.from(new Set(keys)).sort().reverse();
  }, [txs]);

  const filtered = useMemo(() => {
    const result = txs.filter((tx: BtcTxItem) => {
      if (direction !== 'all' && tx.direction !== direction) {
        return false;
      }
      if (month !== 'all' && formatMonthKey(tx.blockTime) !== month) {
        return false;
      }
      return true;
    });

    result.sort((a: BtcTxItem, b: BtcTxItem) => {
      if (sort === 'time-desc') {
        return (b.blockTime ?? 0) - (a.blockTime ?? 0);
      }
      if (sort === 'time-asc') {
        return (a.blockTime ?? 0) - (b.blockTime ?? 0);
      }
      if (sort === 'amount-desc') {
        return Math.abs(b.netSat) - Math.abs(a.netSat);
      }
      return Math.abs(a.netSat) - Math.abs(b.netSat);
    });

    return result;
  }, [txs, direction, month, sort]);

  const isDirty = direction !== 'all' || month !== 'all' || sort !== 'time-desc';

  const resetFilters = () => {
    setDirection('all');
    setMonth('all');
    setSort('time-desc');
  };

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-border px-4 py-3 md:px-5">
        <div>
          <h2 className="text-[14px] font-semibold text-foreground">
            逐笔明细
          </h2>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            已确认交易 · 共 {txs.length} 笔；默认时间从新到旧
          </p>
        </div>
        <p className="hidden text-[10px] text-muted-foreground sm:block">
          点「详情」查看输入输出地址与地址类型
        </p>
      </header>

      {txs.length === 0 ? (
        <p className="px-4 py-6 text-center text-[12px] text-muted-foreground">
          这个地址暂时没有已确认的转账记录。
        </p>
      ) : (
        <>
          <TransactionFilters
            direction={direction}
            month={month}
            sort={sort}
            months={months}
            shownCount={filtered.length}
            totalCount={txs.length}
            isDirty={isDirty}
            onDirectionChange={setDirection}
            onMonthChange={setMonth}
            onSortChange={setSort}
            onReset={resetFilters}
          />

          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-[12px] text-muted-foreground">
                当前筛选条件下没有交易。
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={resetFilters}
              >
                重置筛选
              </Button>
            </div>
          ) : (
            <>
              <div className="hidden lg:block">
                <TransactionTable txs={filtered} />
              </div>
              <div className="lg:hidden">
                <TransactionList txs={filtered} />
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
};

export default ConfirmedTransactions;
