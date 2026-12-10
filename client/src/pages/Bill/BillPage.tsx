import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, RotateCw, Wallet } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import BillDetailsSection from '@client/src/components/bill/BillDetailsSection';
import VerdictPanel from '@client/src/components/verdict/VerdictPanel';
import CopyButton from '@client/src/components/btc/CopyButton';
import BillActions from '@client/src/components/btc/BillActions';
import BillConclusion from '@client/src/components/btc/BillConclusion';
import MonthlySummary from '@client/src/components/btc/MonthlySummary';
import ConfirmedTransactions from '@client/src/components/btc/ConfirmedTransactions';
import PendingTransactions from '@client/src/components/btc/PendingTransactions';
import LimitsNotice from '@client/src/components/btc/LimitsNotice';
import AddressTypeTag from '@client/src/components/btc/AddressTypeTag';
import { useBtcBill } from '@client/src/hooks/useBtcBill';
import { getChainErrorMessage } from '@client/src/api/btc';
import {
  checkBtcAddress,
  formatGeneratedAt,
} from '@client/src/utils/btc';
import { buildBillText } from '@client/src/utils/bill-document';
import type { BtcAddressType } from '@shared/api.interface';
import { cn } from '@/lib/utils';

const BillSkeleton = () => (
  <div className="space-y-4 md:space-y-5">
    <section className="surface-card p-5 md:p-6">
      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-4 h-9 w-48" />
          <Skeleton className="mt-3 h-3 w-56" />
          <div className="mt-6 grid grid-cols-2 gap-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        </div>
        <div className="surface-soft p-4">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="mt-4 h-7 w-36" />
          <Skeleton className="mt-2 h-3 w-28" />
          <Skeleton className="mt-4 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-4/5" />
        </div>
      </div>
    </section>

    <section className="surface-card overflow-hidden">
      <div className="border-b border-border/60 px-5 py-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-2 h-3 w-64" />
      </div>
      <div className="space-y-4 p-5">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        ))}
      </div>
    </section>

    <section className="surface-card overflow-hidden">
      <div className="border-b border-border/60 px-5 py-4">
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="space-y-3 p-5">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-7 w-full" />
        ))}
      </div>
    </section>
  </div>
);

const InvalidAddressState = ({ message }: { message: string }) => (
  <div className="mx-auto flex min-h-[56vh] max-w-lg flex-col items-center justify-center text-center">
    <span className="flex size-14 items-center justify-center rounded-[18px] bg-destructive/8 text-destructive">
      <AlertTriangle className="size-6" />
    </span>
    <h1 className="font-display mt-5 text-[26px] font-semibold">
      这个地址暂时无法生成账单
    </h1>
    <p className="mt-2.5 text-[13px] leading-6 text-muted-foreground">
      {message}
    </p>
    <Button asChild className="mt-6">
      <Link to="/">
        <ArrowLeft className="size-4" />
        重新输入地址
      </Link>
    </Button>
  </div>
);

interface BillViewProps {
  address: string;
  addressType: BtcAddressType;
}

const BillView = ({ address, addressType }: BillViewProps) => {
  const { data: bill, isLoading, isError, error, refetch, isFetching } =
    useBtcBill(address);

  const billText = useMemo(
    () => (bill ? buildBillText(bill) : ''),
    [bill],
  );

  const hasAnyTx =
    bill !== undefined &&
    bill.confirmedTxs.length + bill.pendingTxs.length > 0;

  return (
    <div className="space-y-5 md:space-y-6">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-secondary/70 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            换一个地址
          </Link>
          <div className="flex items-center gap-2">
            {bill ? (
              <div className="hidden md:block">
                <BillActions bill={bill} billText={billText} />
              </div>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="rounded-full text-muted-foreground hover:text-foreground"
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
            <BillActions bill={bill} billText={billText} />
          </div>
        ) : null}

        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-medium text-foreground">
              BTC 账单
            </span>
            <AddressTypeTag
              type={addressType}
              className="rounded-full bg-secondary px-2.5 py-1 text-[11px] text-muted-foreground"
            />
            {bill ? (
              <span className="text-[11px] text-muted-foreground">
                生成于 {formatGeneratedAt(bill.generatedAt)}（北京时间）
              </span>
            ) : null}
          </div>

          <div className="flex items-start gap-2">
            <h1 className="tnum break-all text-[15px] font-medium leading-6 md:text-base">
              {address}
            </h1>
            <CopyButton
              value={address}
              size="icon"
              className="mt-0.5 shrink-0"
            />
          </div>
        </div>
      </header>

      <VerdictPanel chain="btc" address={address} />

      <BillDetailsSection>
        {isLoading ? <BillSkeleton /> : null}

        {isError ? (
        <section className="surface-card p-6 md:p-7">
          <div className="flex items-start gap-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-destructive/8 text-destructive">
              <AlertTriangle className="size-[18px]" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold">
                账单暂时没有拉下来
              </h2>
              <p className="mt-1.5 break-words text-sm leading-6 text-muted-foreground">
                {getChainErrorMessage(
                  error,
                  '公开节点暂时没有返回结果，请稍后重试。',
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
          <div className="space-y-4 md:space-y-5">
            <BillConclusion bill={bill} />

            {!hasAnyTx ? (
              <section className="surface-card flex flex-col items-center px-6 py-14 text-center">
              <span className="flex size-14 items-center justify-center rounded-[18px] bg-secondary text-primary">
                <Wallet className="size-6" />
              </span>
              <h2 className="mt-4 text-[15px] font-semibold">
                这次没有拉到交易记录
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-6 text-muted-foreground">
                地址可能刚创建、还没有收到 BTC，或者记录不在公开接口返回的这一批里。可以换一个地址，或稍后刷新再试。
              </p>
              <div className="mt-6 flex justify-center">
                <Button variant="secondary" asChild>
                  <Link to="/">换一个地址</Link>
                </Button>
              </div>
            </section>
            ) : (
              <>
                <PendingTransactions txs={bill.pendingTxs} />

                <ConfirmedTransactions txs={bill.confirmedTxs} />

                <MonthlySummary
                  summaries={bill.monthlySummaries}
                  confirmedTxs={bill.confirmedTxs}
                />
              </>
            )}

            <LimitsNotice
              confirmedCount={bill.confirmedTxs.length}
              pendingCount={bill.pendingTxs.length}
              confirmedTotal={bill.chainStats.txCount}
              pendingTotal={bill.mempoolStats.txCount}
              truncated={bill.truncated}
            />
          </div>
        ) : null}
      </BillDetailsSection>
    </div>
  );
};

const BillPage = () => {
  const { address = '' } = useParams();
  const check = checkBtcAddress(address);

  if (check.ok === false) {
    return <InvalidAddressState message={check.message} />;
  }

  return (
    <BillView
      address={check.parsed.normalized}
      addressType={check.parsed.type}
    />
  );
};

export default BillPage;
