import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, RotateCw, Wallet } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import CopyButton from '@client/src/components/btc/CopyButton';
import BillActions from '@client/src/components/btc/BillActions';
import BillConclusion from '@client/src/components/btc/BillConclusion';
import MonthlySummary from '@client/src/components/btc/MonthlySummary';
import TransactionTable from '@client/src/components/btc/TransactionTable';
import TransactionList from '@client/src/components/btc/TransactionList';
import PendingTransactions from '@client/src/components/btc/PendingTransactions';
import LimitsNotice from '@client/src/components/btc/LimitsNotice';
import AddressTypeTag from '@client/src/components/btc/AddressTypeTag';
import { useBtcBill } from '@client/src/hooks/useBtcBill';
import { getBtcErrorMessage } from '@client/src/api/btc';
import {
  checkBtcAddress,
  formatGeneratedAt,
} from '@client/src/utils/btc';
import { buildBillText } from '@client/src/utils/bill-document';
import type { BtcAddressType } from '@shared/api.interface';
import { cn } from '@/lib/utils';

const BillSkeleton = () => (
  <div className="space-y-5">
    <div className="rounded-lg border border-border bg-card p-5 md:p-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-3 h-8 w-48" />
          <Skeleton className="mt-3 h-3 w-56" />
          <div className="mt-5 grid grid-cols-2 gap-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        </div>
        <div className="rounded-md border border-border p-4">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="mt-4 h-7 w-36" />
          <Skeleton className="mt-2 h-3 w-28" />
          <Skeleton className="mt-4 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-4/5" />
        </div>
      </div>
    </div>

    <section className="rounded-lg border border-border bg-card">
      <div className="border-b border-border px-4 py-3 md:px-5">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-2 h-3 w-64" />
      </div>
      <div className="space-y-4 p-4 md:p-5">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        ))}
      </div>
    </section>

    <section className="rounded-lg border border-border bg-card">
      <div className="border-b border-border px-4 py-3 md:px-5">
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="space-y-3 p-4 md:p-5">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-7 w-full" />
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
                <BillActions bill={bill} billText={billText} />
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
            <BillActions bill={bill} billText={billText} />
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground">
            BTC 账单
          </p>
          <AddressTypeTag
            type={addressType}
            className="border-primary/20 bg-accent px-2 py-0.5 text-[11px] text-primary"
          />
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
          先看余额和最近一笔到没到账，再看每月收付和逐笔明细。
        </p>
      </header>

      {isLoading ? <BillSkeleton /> : null}

      {isError ? (
        <section className="rounded-lg border border-destructive/25 bg-card p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold">账单暂时没有拉下来</h2>
              <p className="mt-1.5 break-words text-sm leading-6 text-muted-foreground">
                {getBtcErrorMessage(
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
        <div className="space-y-5">
          <BillConclusion bill={bill} />

          {!hasAnyTx ? (
            <section className="rounded-lg border border-border bg-card px-6 py-12 text-center">
              <Wallet className="mx-auto size-8 text-muted-foreground" />
              <h2 className="mt-3 text-sm font-semibold">
                这次没有拉到交易记录
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-6 text-muted-foreground">
                地址可能刚创建、还没有收到 BTC，或者记录不在公开接口返回的这一批里。可以换一个地址，或稍后刷新再试。
              </p>
              <div className="mt-5 flex justify-center">
                <Button variant="outline" asChild>
                  <Link to="/">换一个地址</Link>
                </Button>
              </div>
            </section>
          ) : (
            <>
              <PendingTransactions txs={bill.pendingTxs} />

              <section className="rounded-lg border border-border bg-card">
                <header className="flex flex-wrap items-end justify-between gap-2 border-b border-border px-4 py-3 md:px-5">
                  <div>
                    <h2 className="text-sm font-semibold">逐笔明细</h2>
                    <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
                      已确认交易，按时间倒序 · 共 {bill.confirmedTxs.length}{' '}
                      笔；金额写实际到账或扣款，手续费单独标
                    </p>
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    点带虚线的名词可看解释
                  </span>
                </header>
                {bill.confirmedTxs.length === 0 ? (
                  <p className="px-5 py-10 text-center text-sm text-muted-foreground">
                    还没有已确认交易，待打包交易确认后会出现在这里。
                  </p>
                ) : (
                  <>
                    <div className="hidden lg:block">
                      <TransactionTable txs={bill.confirmedTxs} />
                    </div>
                    <div className="lg:hidden">
                      <TransactionList txs={bill.confirmedTxs} />
                    </div>
                  </>
                )}
              </section>

              <MonthlySummary
                summaries={bill.monthlySummaries}
                confirmedTxs={bill.confirmedTxs}
              />
            </>
          )}

          <LimitsNotice
            confirmedCount={bill.confirmedTxs.length}
            pendingCount={bill.pendingTxs.length}
            truncated={bill.truncated}
          />
        </div>
      ) : null}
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
