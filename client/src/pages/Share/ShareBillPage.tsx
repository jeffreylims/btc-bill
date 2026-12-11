import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';

import type { BillShareView } from '@shared/api.interface';
import { getChainErrorMessage } from '@client/src/api/btc';
import BillPaper from '@client/src/components/bill/BillPaper';
import BrandMark from '@client/src/components/BrandMark';
import CopyButton from '@client/src/components/bill/CopyButton';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { useSharedBill } from '@client/src/hooks/useBillShare';

const SHARE_PAGE_TITLE = '链上账单 · 只读分享';

/** 分享页不进搜索引擎：路由渲染期间在 head 里挂 noindex（平台预览的 HTML 壳不归应用控制） */
const useNoIndexMeta = (): void => {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    const previousTitle = document.title;
    document.title = SHARE_PAGE_TITLE;
    return () => {
      meta.remove();
      document.title = previousTitle;
    };
  }, []);
};

const ShareSkeleton = () => (
  <div className="sheet mt-5 px-4 pb-6 pt-5 md:px-7 md:pb-8 md:pt-6">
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
    </div>
    <div className="mt-6 space-y-3 border-t border-border pt-4">
      {[0, 1, 2, 3, 4].map((index) => (
        <Skeleton key={index} className="h-4 w-full" />
      ))}
    </div>
  </div>
);

const ShareBillPage = () => {
  const { token = '' } = useParams();
  const query = useSharedBill(token.trim());
  const data: BillShareView | undefined = query.data;
  useNoIndexMeta();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="mx-auto flex h-[68px] w-full max-w-[1120px] items-center justify-between gap-3 px-5 md:px-8">
          <span className="flex items-center gap-3">
            <BrandMark />
            <span className="flex flex-col">
              <span className="font-display text-[16px] font-semibold leading-none">
                链上账单
              </span>
              <span className="mt-1.5 text-[10px] font-medium tracking-[0.08em] text-muted-foreground">
                只读分享
              </span>
            </span>
          </span>
          {data ? (
            <span className="rounded-[2px] border border-border px-2 py-[3px] text-[11px] text-muted-foreground">
              有效期至 {data.share.expiresAtText}
            </span>
          ) : null}
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1120px] flex-1 px-5 pb-16 pt-7 md:px-8 md:pt-9">
        {query.isLoading ? <ShareSkeleton /> : null}

        {query.isError ? (
          <section className="sheet px-5 py-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 size-[18px] shrink-0 text-primary" />
              <div className="min-w-0">
                <h1 className="text-[14px] font-semibold">
                  这个分享链接打不开
                </h1>
                <p className="mt-1.5 break-words text-[12px] leading-6 text-muted-foreground">
                  {getChainErrorMessage(
                    query.error,
                    '这个分享链接已过期或已被用完，可以请对方重新生成一份。',
                  )}
                </p>
              </div>
            </div>
          </section>
        ) : null}

        {data ? (
          <>
            <header>
              <div className="flex items-start gap-2">
                <h1 className="tnum break-all text-[13px] font-medium leading-6 text-foreground md:text-[14px]">
                  {data.view.address}
                </h1>
                <CopyButton
                  value={data.view.address}
                  size="icon"
                  className="shrink-0"
                />
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] leading-5 text-muted-foreground">
                {data.view.addressTypeLabel ? (
                  <span className="rounded-[2px] border border-border px-1.5 py-[1px]">
                    {data.view.addressTypeLabel}
                  </span>
                ) : null}
                <span>{data.view.chainName} 账单</span>
                <span aria-hidden="true">/</span>
                <span className="tnum">
                  生成于 {data.view.generatedAtText}
                </span>
              </div>
              <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
                这是一份只读分享，只能查看这份账单；最多可打开{' '}
                <span className="tnum">{data.share.maxViews}</span> 次，剩余{' '}
                <span className="tnum">{data.share.remainingViews}</span> 次。
              </p>
            </header>
            <BillPaper view={data.view} />
          </>
        ) : null}
      </main>

      <footer className="mx-auto w-full max-w-[1120px] px-5 md:px-8">
        <p className="border-t border-border/70 py-6 text-[11px] leading-5 text-muted-foreground">
          仅陈述链上已发生的事实，不代表风险判断，也不构成投资建议。
        </p>
      </footer>
    </div>
  );
};

export default ShareBillPage;
