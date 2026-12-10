import { Link } from 'react-router-dom';
import { ArrowLeft, FileQuestion } from 'lucide-react';

import BrandMark from '@client/src/components/BrandMark';
import { Button } from '@client/src/components/ui/button';

const NotFound = () => (
  <div className="flex min-h-screen flex-col bg-background text-foreground">
    <header className="border-b border-border/60">
      <div className="mx-auto flex h-[68px] w-full max-w-[1120px] items-center justify-between px-5 md:px-8">
        <Link
          to="/"
          className="group flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/15"
        >
          <BrandMark />
          <span className="flex flex-col">
            <span className="font-display text-[16px] font-semibold leading-none">
              链上账单
            </span>
            <span className="mt-1.5 text-[10px] font-medium tracking-[0.08em] text-muted-foreground">
              地址检查 · 只读
            </span>
          </span>
        </Link>
        <span className="rounded-full bg-secondary px-3 py-1.5 text-[11px] text-muted-foreground">
          页面不存在
        </span>
      </div>
    </header>

    <main className="flex flex-1 items-center justify-center px-5 py-16 md:px-8">
      <section className="surface-float rise w-full max-w-lg p-8 text-center md:p-10">
        <div className="mx-auto flex size-14 items-center justify-center rounded-[18px] bg-secondary text-primary">
          <FileQuestion className="size-6" />
        </div>
        <p className="eyebrow mt-6">404</p>
        <h1 className="font-display mt-2 text-[30px] font-semibold leading-tight">
          这页不在账单里
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-[13px] leading-6 text-muted-foreground">
          链接可能写错了，或者页面已经移动。回到首页粘贴一个地址，就能重新生成账单。
        </p>
        <Button asChild size="lg" className="mt-7">
          <Link to="/">
            <ArrowLeft className="size-4" />
            返回首页
          </Link>
        </Button>
      </section>
    </main>

    <footer className="mx-auto w-full max-w-[1120px] px-5 py-6 md:px-8">
      <p className="border-t border-border/70 pt-4 text-[11px] text-muted-foreground">
        只陈述链上已发生的记录
      </p>
    </footer>
  </div>
);

export default NotFound;
