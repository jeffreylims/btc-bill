import type { ReactNode } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
} from 'lucide-react';

import type { AccountAddressBill } from '@shared/api.interface';
import {
  formatBlockTime,
  shortenMiddle,
} from '@client/src/utils/btc';
import {
  formatAtomic,
  isZeroAtomic,
} from '@client/src/utils/account';
import {
  accountTxAmountText,
  getAccountTotals,
} from '@client/src/utils/account-summary';
import { cn } from '@/lib/utils';

import AccountDirectionBadge from './AccountDirectionBadge';
import AccountStatusBadge from './AccountStatusBadge';

interface AccountConclusionProps {
  bill: AccountAddressBill;
}

interface StatCardProps {
  icon: typeof Wallet;
  label: string;
  amount: string;
  hint: string;
  amountClassName?: string;
  children?: ReactNode;
}

const StatCard = ({
  icon: Icon,
  label,
  amount,
  hint,
  amountClassName,
  children,
}: StatCardProps) => (
  <div className="surface-soft min-w-0 p-4">
    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
      <Icon className="size-3.5 text-primary" strokeWidth={1.75} />
      <span>{label}</span>
    </div>
    <p
      className={cn(
        'tnum mt-2 break-all text-[18px] font-semibold leading-tight',
        amountClassName,
      )}
    >
      {amount}
    </p>
    <p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">
      {hint}
    </p>
    {children}
  </div>
);

const AccountConclusion = ({ bill }: AccountConclusionProps) => {
  const totals = getAccountTotals(bill.confirmedTxs);
  const latest = bill.confirmedTxs[0];
  return (
    <section
      className="surface-card p-5 md:p-6"
      data-ai-section-type="card-stat"
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        icon={Wallet}
        label="当前余额"
        amount={`${formatAtomic(bill.balanceAtomic, bill.decimals)} ${
          bill.symbol
        }`}
        hint={`地址当前全部 ${bill.symbol} 主币余额，来自 ${bill.dataSourceName}`}
      />
      <StatCard
        icon={ArrowDownLeft}
        label="本批到账"
        amount={
          isZeroAtomic(totals.incomeAtomic.toString())
            ? `— ${bill.symbol}`
            : `+${formatAtomic(
                totals.incomeAtomic.toString(),
                bill.decimals,
              )} ${bill.symbol}`
        }
        hint={`${totals.incomeCount} 笔成功收入；不含自转，失败交易不计到账`}
        amountClassName="text-status-income"
      />
      <StatCard
        icon={ArrowUpRight}
        label="本批扣款"
        amount={
          isZeroAtomic(totals.expenseAtomic.toString())
            ? `— ${bill.symbol}`
            : `-${formatAtomic(
                totals.expenseAtomic.toString(),
                bill.decimals,
              )} ${bill.symbol}`
        }
        hint={`${totals.expenseCount} 笔支出，已含本地址支付的${bill.feeLabel}；失败交易的${bill.feeLabel}也算扣款`}
        amountClassName="text-status-expense"
      />
      <StatCard
        icon={Activity}
        label="最近一笔"
        amount={
          latest
            ? `${accountTxAmountText(latest, bill.decimals)} ${bill.symbol}`
            : '暂无交易'
        }
        hint={latest ? formatBlockTime(latest.blockTime) : '这个地址还没有本批交易'}
        amountClassName={
          latest
            ? latest.direction === 'in' && !latest.isError
              ? 'text-status-income'
              : latest.direction === 'out' || latest.isError
                ? 'text-status-expense'
                : 'text-muted-foreground'
            : 'text-muted-foreground'
        }
      >
        {latest ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <AccountDirectionBadge tx={latest} />
            <AccountStatusBadge tx={latest} />
            <span className="tnum text-[10px] text-muted-foreground">
              {shortenMiddle(latest.hash, 8, 6)}
            </span>
          </div>
        ) : null}
      </StatCard>
      </div>
    </section>
  );
};

export default AccountConclusion;
