import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, RotateCw, Wallet } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import BillDetailsSection from '@client/src/components/bill/BillDetailsSection';
import VerdictPanel from '@client/src/components/verdict/VerdictPanel';
import CopyButton from '@client/src/components/btc/CopyButton';
import GlossaryTerm from '@client/src/components/btc/GlossaryTerm';
import EthBillActions from '@client/src/components/eth/EthBillActions';
import EthBillConclusion from '@client/src/components/eth/EthBillConclusion';
import EthConfirmedTransactions from '@client/src/components/eth/EthConfirmedTransactions';
import EthLimitsNotice from '@client/src/components/eth/EthLimitsNotice';
import EthMonthlySummary from '@client/src/components/eth/EthMonthlySummary';
import { useEthBill } from '@client/src/hooks/useEthBill';
import { getChainErrorMessage } from '@client/src/api/btc';
import { formatGeneratedAt } from '@client/src/utils/btc';
import { buildEthBillText } from '@client/src/utils/eth-bill-document';
import { checkEthAddress } from '@client/src/utils/eth';
import { cn } from '@/lib/utils';

const EthBillSkeleton = () => (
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

const EthBillView = ({ address }: { address: string }) => {
  const { data: bill, isLoading, isError, error, refetch, isFetching } =
    useEthBill(address);

  const billText = useMemo(
    () => (bill ? buildEthBillText(bill) : ''),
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
                <EthBillActions bill={bill} billText={billText} />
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
            <EthBillActions bill={bill} billText={billText} />
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground">
            ETH 账单
          </p>
          <span className="rounded-sm border border-primary/20 bg-accent px-2 py-0.5 text-[11px] text-primary">
            <GlossaryTerm term="ethAddress">0x 地址</GlossaryTerm>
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
          {bill?.dataSourceName ?? 'Routescan'} 公开接口。
        </p>
      </header>

      <VerdictPanel chain="eth" address={address} />

      <BillDetailsSection>
        {isLoading ? <EthBillSkeleton /> : null}

        {isError ? (
        <section className="rounded-lg border border-destructive/25 bg-card p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold">账单暂时没有拉下来</h2>
              <p className="mt-1.5 break-words text-sm leading-6 text-muted-foreground">
                {getChainErrorMessage(
                  error,
                  '以太坊数据服务暂时没有返回结果，请稍后重试。',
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
            <EthBillConclusion bill={bill} />

            {bill.confirmedTxs.length === 0 ? (
              <section className="rounded-lg border border-border bg-card px-6 py-12 text-center">
              <Wallet className="mx-auto size-8 text-muted-foreground" />
              <h2 className="mt-3 text-sm font-semibold">
                这次没有拉到普通 ETH 转账
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-6 text-muted-foreground">
                地址可能刚创建、还没有普通 ETH 转账，或者只有 ERC-20
                代币转账、合约内部转账，这些不在本工具的统计范围内。可以换一个地址，或稍后刷新再试。
              </p>
              <div className="mt-5 flex justify-center">
                <Button variant="outline" asChild>
                  <Link to="/">换一个地址</Link>
                </Button>
              </div>
            </section>
            ) : (
              <>
                <EthConfirmedTransactions txs={bill.confirmedTxs} />
                <EthMonthlySummary
                  summaries={bill.monthlySummaries}
                  confirmedTxs={bill.confirmedTxs}
                />
              </>
            )}

            <EthLimitsNotice bill={bill} />
          </div>
        ) : null}
      </BillDetailsSection>
    </div>
  );
};

const EthBillPage = () => {
  const { address = '' } = useParams();
  const check = checkEthAddress(address);

  if (check.ok === false) {
    return <InvalidAddressState message={check.message} />;
  }

  return <EthBillView address={check.address} />;
};

export default EthBillPage;
