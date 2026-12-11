import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, RotateCw } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import BillActions from '@client/src/components/bill/BillActions';
import BillHeadline from '@client/src/components/bill/BillHeadline';
import BillSummaryStrip from '@client/src/components/bill/BillSummaryStrip';
import BillViewLimits from '@client/src/components/bill/BillViewLimits';
import BillViewMonthly from '@client/src/components/bill/BillViewMonthly';
import BillViewTransactions from '@client/src/components/bill/BillViewTransactions';
import CopyButton from '@client/src/components/bill/CopyButton';
import { useBillView } from '@client/src/hooks/useBillView';
import { getChainErrorMessage } from '@client/src/api/btc';
import { cn } from '@/lib/utils';

interface ChainBillPageProps {
  chain: string;
  address?: string;
}

const BillSkeleton = () => (
  <div className="sheet px-4 pb-6 pt-5 md:px-7 md:pb-8 md:pt-6">
    <div className="grid grid-cols-3 divide-x divide-border py-2">
      {[0, 1, 2].map((index) => (
        <div key={index} className="px-3">
          <Skeleton className="h-2.5 w-16" />
          <Skeleton className="mt-3 h-7 w-full max-w-[150px]" />
          <Skeleton className="mt-2 h-2.5 w-20" />
        </div>
      ))}
    </div>
    <div className="mt-5 border-t border-border pt-4">
      <Skeleton className="h-2.5 w-24" />
      <Skeleton className="mt-3 h-6 w-[86%]" />
      <Skeleton className="mt-2 h-2.5 w-[70%]" />
      <Skeleton className="mt-1.5 h-2.5 w-[52%]" />
    </div>
    <div className="mt-6 border-t border-border pt-4">
      <Skeleton className="h-3 w-24" />
      {[0, 1, 2, 3, 4].map((index) => (
        <div
          key={index}
          className="grid grid-cols-[76px_minmax(0,1fr)_100px] gap-3 border-b border-border/70 py-3"
        >
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-full max-w-[180px]" />
          <Skeleton className="h-3 w-full" />
        </div>
      ))}
    </div>
  </div>
);

const ChainBillPage = ({ chain, address }: ChainBillPageProps) => {
  const { address: routeAddress = '' } = useParams();
  const target = (address ?? routeAddress).trim();
  const query = useBillView(chain, target);
  const view = query.data;

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 pb-16 pt-5 md:px-8 md:pt-7">
      <header>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            换一个地址
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            {view ? <BillActions document={view.document} compact /> : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void query.refetch()}
              disabled={query.isFetching}
              aria-label="刷新账单"
            >
              <RotateCw
                className={cn('size-3.5', query.isFetching && 'animate-spin')}
              />
              刷新
            </Button>
          </div>
        </div>

        <div className="mt-5 flex items-start gap-2">
          <h1 className="tnum break-all text-[13px] font-medium leading-6 text-foreground md:text-[14px]">
            {view?.address ?? target}
          </h1>
          <CopyButton
            value={view?.address ?? target}
            size="icon"
            className="shrink-0"
          />
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] leading-5 text-muted-foreground">
          {view?.addressTypeLabel ? (
            <span className="rounded-[2px] border border-border px-1.5 py-[1px]">
              {view.addressTypeLabel}
            </span>
          ) : null}
          <span>{view?.chainName ?? chain.toUpperCase()} 账单</span>
          {view ? (
            <>
              <span aria-hidden="true">/</span>
              <span className="tnum">生成于 {view.generatedAtText}</span>
            </>
          ) : null}
        </div>
      </header>

      {query.isLoading ? (
        <div className="mt-5">
          <BillSkeleton />
        </div>
      ) : null}

      {query.isError ? (
        <section className="sheet mt-5 px-5 py-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-[18px] shrink-0 text-primary" />
            <div className="min-w-0">
              <h2 className="text-[14px] font-semibold">
                这个地址暂时无法生成账单
              </h2>
              <p className="mt-1.5 break-words text-[12px] leading-6 text-muted-foreground">
                {getChainErrorMessage(
                  query.error,
                  '公开节点暂时没有返回结果，请稍后重试。',
                )}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button type="button" onClick={() => void query.refetch()}>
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

      {view ? (
        <article className="sheet mt-5 px-4 pb-6 pt-1 md:px-7 md:pb-8">
          <BillSummaryStrip view={view} />
          <div className="rule" />
          <BillHeadline conclusion={view.conclusion} />
          <BillViewTransactions view={view} />
          <BillViewMonthly view={view} />
          <BillViewLimits view={view} />
        </article>
      ) : null}
    </div>
  );
};

export default ChainBillPage;
