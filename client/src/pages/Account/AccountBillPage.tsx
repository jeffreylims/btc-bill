import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, RotateCw } from 'lucide-react';

import type { AccountChainKey } from '@shared/api.interface';
import { isAccountChainKey } from '@shared/api.interface';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import BillDetailsSection from '@client/src/components/bill/BillDetailsSection';
import VerdictPanel from '@client/src/components/verdict/VerdictPanel';
import CopyButton from '@client/src/components/btc/CopyButton';
import AccountBillActions from '@client/src/components/account/AccountBillActions';
import AccountConclusion from '@client/src/components/account/AccountConclusion';
import AccountLimitsNotice from '@client/src/components/account/AccountLimitsNotice';
import AccountMonthlySummary from '@client/src/components/account/AccountMonthlySummary';
import AccountTransactionTable from '@client/src/components/account/AccountTransactionTable';
import { useAccountBill } from '@client/src/hooks/useAccountBill';
import { useChainConfigs } from '@client/src/hooks/useChainConfigs';
import { getChainErrorMessage } from '@client/src/api/btc';
import { formatGeneratedAt } from '@client/src/utils/btc';
import { buildAccountBillText } from '@client/src/utils/account-bill-document';
import {
  checkSolanaAddress,
  checkTronAddress,
} from '@client/src/utils/account';
import { cn } from '@/lib/utils';

const AccountBillSkeleton = () => (
  <div className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="rounded-lg border border-border bg-card p-5 md:p-6"
        >
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-3 h-6 w-36" />
          <Skeleton className="mt-2 h-3 w-48" />
        </div>
      ))}
    </div>
    <section className="rounded-lg border border-border bg-card">
      <div className="border-b border-border px-4 py-3 md:px-5">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-2 h-3 w-64" />
      </div>
      <div className="space-y-3 p-4 md:p-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-8 w-full" />
        ))}
      </div>
    </section>
    <section className="rounded-lg border border-border bg-card">
      <div className="border-b border-border px-4 py-3 md:px-5">
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="space-y-4 p-4 md:p-5">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-10 w-full" />
        ))}
      </div>
    </section>
  </div>
);

const InvalidAddressState = ({ message }: { message: string }) => (
  <div className="mx-auto max-w-lg rounded-lg border border-border bg-card p-6 text-center">
    <h1 className="text-base font-semibold">这个地址暂时无法生成账单</h1>
    <p className="mt-2 text-sm leading-6 text-muted-foreground">{message}</p>
    <Button asChild className="mt-5">
      <Link to="/">重新输入地址</Link>
    </Button>
  </div>
);

const AccountBillView = ({
  chain,
  address,
}: {
  chain: AccountChainKey;
  address: string;
}) => {
  const { data: configs } = useChainConfigs();
  const { data: bill, isLoading, isError, error, refetch, isFetching } =
    useAccountBill(chain, address);
  const chainConfig = configs?.chains.find((item) => item.key === chain);

  const billText = useMemo(
    () => (bill ? buildAccountBillText(bill) : ''),
    [bill],
  );

  return (
    <div className="space-y-5">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            换一个地址
          </Link>
          <div className="flex items-center gap-1.5">
            {bill ? (
              <div className="hidden md:block">
                <AccountBillActions bill={bill} billText={billText} />
              </div>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void refetch()}
              disabled={isFetching || isLoading}
              aria-label="刷新账单"
            >
              <RotateCw
                className={cn('size-3.5', isFetching && 'animate-spin')}
              />
              刷新
            </Button>
          </div>
        </div>

        {bill ? (
          <div className="md:hidden">
            <AccountBillActions bill={bill} billText={billText} />
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground">
            {chainConfig?.name ?? bill?.symbol ?? chain.toUpperCase()} 账单
          </p>
          <span className="rounded-sm border border-primary/20 bg-accent px-2 py-0.5 text-[11px] text-primary">
            {chainConfig?.addressLabel ??
              (chain === 'tron' ? 'T 地址' : 'Solana 地址')}
          </span>
          {bill ? (
            <span className="text-[11px] text-muted-foreground">
              生成于 {formatGeneratedAt(bill.generatedAt)}（北京时间）
            </span>
          ) : null}
        </div>

        <div className="flex items-start gap-2">
          <h1 className="tnum break-all text-lg font-semibold leading-7 md:text-xl">
            {address}
          </h1>
          <CopyButton value={address} size="icon" className="mt-0.5 shrink-0" />
        </div>
        <p className="text-[11px] leading-5 text-muted-foreground">
          先看这个地址能不能打钱、为什么，需要时再展开完整流水。数据来自{' '}
          {bill?.dataSourceName ?? chainConfig?.dataSourceName ?? '公开接口'}。
        </p>
      </header>

      <VerdictPanel chain={chain} address={address} />

      <BillDetailsSection>
        {isLoading ? <AccountBillSkeleton /> : null}

        {isError ? (
        <section className="rounded-lg border border-destructive/25 bg-card p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold">账单暂时没有拉下来</h2>
              <p className="mt-1.5 break-words text-sm leading-6 text-muted-foreground">
                {getChainErrorMessage(
                  error,
                  `${chainConfig?.name ?? chain} 数据服务暂时没有返回结果，请稍后重试。`,
                )}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button type="button" onClick={() => void refetch()}>
                  <RotateCw className="size-4" />
                  重试
                </Button>
                <Button variant="outline" asChild>
                  <Link to="/">换一个地址</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
        ) : null}

        {bill ? (
          <div className="space-y-5">
            <AccountConclusion bill={bill} />
            <AccountMonthlySummary bill={bill} />
            <AccountTransactionTable bill={bill} />
            <AccountLimitsNotice bill={bill} />
            <p className="pb-2 text-center text-[10px] leading-5 text-muted-foreground">
              以上为链上记录的客观整理，不判断风险，也不构成投资建议。
            </p>
          </div>
        ) : null}
      </BillDetailsSection>
    </div>
  );
};

const AccountBillPage = () => {
  const { chain = '', address = '' } = useParams();

  if (isAccountChainKey(chain) === false) {
    return (
      <InvalidAddressState message="这条链暂时没有接入账单，请回到首页选择 TRON、Solana 或其他已开放的链。" />
    );
  }

  const check =
    chain === 'tron' ? checkTronAddress(address) : checkSolanaAddress(address);

  if (check.ok === false) {
    return <InvalidAddressState message={check.message} />;
  }

  return <AccountBillView chain={chain} address={check.address} />;
};

export default AccountBillPage;
