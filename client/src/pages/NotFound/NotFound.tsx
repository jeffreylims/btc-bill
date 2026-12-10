import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bitcoin,
  FileQuestion,
} from 'lucide-react';

import { Button } from '@client/src/components/ui/button';

const NotFound = () => (
  <div className="relative flex min-h-screen flex-col overflow-hidden bg-background px-5 py-5 md:px-8">
    <div
      className="paper-grid pointer-events-none absolute inset-0 opacity-50"
      aria-hidden="true"
    />

    <header className="relative flex items-center justify-between gap-4">
      <Link
        to="/"
        className="group inline-flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      >
        <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground transition-colors group-hover:bg-primary/90">
          <Bitcoin className="size-4" strokeWidth={1.75} />
        </span>
        <span className="font-display text-sm font-bold tracking-tight">
          BTC 链上账单
        </span>
      </Link>
      <span className="inline-flex h-7 items-center rounded border border-border bg-card px-2.5 text-[11px] text-muted-foreground">
        页面不存在
      </span>
    </header>

    <main className="relative flex flex-1 items-center justify-center py-10">
      <section className="w-full max-w-xl rounded-lg border border-border bg-card p-6 shadow-md md:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="flex size-12 items-center justify-center rounded-md border border-border bg-secondary text-primary">
            <FileQuestion className="size-5" strokeWidth={1.5} />
          </div>
          <span className="tnum text-[11px] font-medium text-muted-foreground">
            404
          </span>
        </div>

        <p className="mt-6 text-[11px] font-medium tracking-[0.14em] text-primary">
          页面走丢了
        </p>
        <h1 className="mt-2 font-display text-[30px] font-bold leading-tight tracking-tight">
          这页不在账单里
        </h1>
        <p className="mt-3 text-[13px] leading-6 text-muted-foreground">
          链接可能写错了，或者页面已经移动。回到首页粘贴一个 BTC
          地址，就能重新生成账单。
        </p>

        <div className="mt-6 border-t border-dashed border-border pt-5">
          <Button asChild className="h-10 rounded-md">
            <Link to="/">
              <ArrowLeft className="size-3.5" />
              返回首页
            </Link>
          </Button>
        </div>
      </section>
    </main>

    <footer className="relative border-t border-border pt-3 text-[11px] text-muted-foreground">
      只读 · 公开链上数据，不构成投资建议。
    </footer>
  </div>
);

export default NotFound;
