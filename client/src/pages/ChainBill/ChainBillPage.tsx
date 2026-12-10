import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, RotateCw } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import BillActions from '@client/src/components/bill/BillActions';
import BillDetailsSection from '@client/src/components/bill/BillDetailsSection';
import BillViewConclusion from '@client/src/components/bill/BillViewConclusion';
import BillViewLimits from '@client/src/components/bill/BillViewLimits';
import BillViewMonthly from '@client/src/components/bill/BillViewMonthly';
import BillViewTransactions from '@client/src/components/bill/BillViewTransactions';
import CopyButton from '@client/src/components/bill/CopyButton';
import VerdictPanel from '@client/src/components/verdict/VerdictPanel';
import { useBillView } from '@client/src/hooks/useBillView';
import { getChainErrorMessage } from '@client/src/api/btc';
import { cn } from '@/lib/utils';

interface ChainBillPageProps {
  chain: string;
  address?: string;
}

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
        <Skeleton className="h-44 w-full rounded-[16px]" />
      </div>
    </section>
    <Skeleton className="h-64 w-full rounded-[22px]" />
    <Skeleton className="h-56 w-full rounded-[22px]" />
  </div>
);

const ChainBillPage = ({ chain, address }: ChainBillPageProps) => {
  const { address: routeAddress = '' } = useParams();
  const target = (address ?? routeAddress).trim();
  const query = useBillView(chain, target);
  const view = query.data;

  const details = view ? (
    <>
      <BillViewConclusion view={view} />
      {view.conclusionLayout === 'balance' ? (
        <>
          <BillViewTransactions view={view} />
          <BillViewMonthly view={view} />
        </>
      ) : (
        <>
          <BillViewMonthly view={view} />
          <BillViewTransactions view={view} />
        </>
      )}
      <BillViewLimits view={view} />
    </>
  ) : null;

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
            {view ? (
              <div className="hidden md:block">
                <BillActions document={view.document} compact />
              </div>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="rounded-full text-muted-foreground hover:text-foreground"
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

        {view ? (
          <div className="md:hidden">
            <BillActions document={view.document} compact />
          </div>
        ) : null}

        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-medium text-foreground">
              {view?.chainName ?? chain.toUpperCase()} 账单
            </span>
            {view?.addressTypeLabel ? (
              <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] text-muted-foreground">
                {view.addressTypeLabel}
              </span>
            ) : null}
            {view ? (
              <span className="text-[11px] text-muted-foreground">
                生成于 {view.generatedAtText}
              </span>
            ) : null}
          </div>
          <div className="flex items-start gap-2">
            <h1 className="tnum break-all text-[15px] font-medium leading-6 md:text-base">
              {view?.address ?? target}
            </h1>
            <CopyButton
              value={view?.address ?? target}
              size="icon"
              className="mt-0.5 shrink-0"
            />
          </div>
        </div>
      </header>

      {view ? <VerdictPanel conclusion={view.conclusion} /> : null}
      {!view && query.isLoading ? <VerdictPanel loading /> : null}

      <BillDetailsSection>
        {query.isLoading ? <BillSkeleton /> : null}

        {query.isError ? (
          <section className="surface-card p-6 md:p-7">
            <div className="flex items-start gap-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-destructive/8 text-destructive">
                <AlertTriangle className="size-[18px]" />
              </span>
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold">
                  这个地址暂时无法生成账单
                </h2>
                <p className="mt-1.5 break-words text-sm leading-6 text-muted-foreground">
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

        {details}
      </BillDetailsSection>
    </div>
  );
};

export default ChainBillPage;
