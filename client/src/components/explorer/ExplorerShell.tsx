import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, RotateCw } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';

interface ExplorerShellProps {
  title: string;
  subtitle?: string;
  backTo?: string;
  backLabel?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export const ExplorerShell = ({
  title,
  subtitle,
  backTo,
  backLabel = '返回区块浏览器',
  actions,
  children,
}: ExplorerShellProps) => {
  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 py-8 md:px-8 md:py-10">
      {backTo ? (
        <Link
          to={backTo}
          className="mb-4 inline-flex items-center gap-1.5 text-[12px] text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          {backLabel}
        </Link>
      ) : null}
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words font-display text-[26px] leading-tight text-foreground md:text-[30px]">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1.5 break-words text-[13px] text-muted-foreground">
              {subtitle}
            </p>
          ) : null}
        </div>
        {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
      </header>
      <p className="mb-5 text-[11px] leading-relaxed text-muted-foreground">
        数据来自公开 Esplora 接口（mempool.space / blockstream.info），是最近一段可见记录，不是完整历史索引。
      </p>
      {children}
    </div>
  );
};

interface ExplorerErrorStateProps {
  message: string;
  onRetry: () => void;
}

export const ExplorerErrorState = ({
  message,
  onRetry,
}: ExplorerErrorStateProps) => {
  return (
    <div className="sheet flex flex-col items-start gap-3 p-6">
      <p className="text-[14px] text-foreground">{message}</p>
      <p className="text-[12px] text-muted-foreground">
        公开节点有时会短暂限流，稍等几秒再试即可。
      </p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RotateCw />
        重新加载
      </Button>
    </div>
  );
};

interface ExplorerEmptyStateProps {
  title: string;
  description?: string;
}

export const ExplorerEmptyState = ({
  title,
  description,
}: ExplorerEmptyStateProps) => {
  return (
    <div className="sheet flex flex-col items-start gap-2 p-6">
      <p className="text-[14px] text-foreground">{title}</p>
      {description ? (
        <p className="text-[12px] text-muted-foreground">{description}</p>
      ) : null}
    </div>
  );
};

export const ExplorerQuerySkeleton = ({ rows = 4 }: { rows?: number }) => {
  return (
    <div className="sheet divide-y divide-border" aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-3 p-4">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 flex-1" />
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </div>
  );
};
