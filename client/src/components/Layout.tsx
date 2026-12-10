import { Link, Outlet } from 'react-router-dom';
import { ReceiptText } from 'lucide-react';

const Layout = () => {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-[1200px] items-center justify-between px-5 md:px-8">
          <Link
            to="/"
            className="group flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <ReceiptText className="size-4" />
            </span>
            <span className="font-display text-[15px] font-bold">
              链上账单
            </span>
          </Link>
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="size-1.5 rounded-full bg-status-income" />
            只读 · 公开链上数据
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-5 pb-16 pt-8 md:px-8 md:pt-10">
        <Outlet />
      </main>

      <footer className="mx-auto w-full max-w-[1200px] px-5 pb-8 md:px-8">
        <p className="border-t border-border pt-4 text-[11px] text-muted-foreground">
          数据来源：mempool.space / blockstream.info / Routescan / TronGrid / Solana 公共 RPC
        </p>
      </footer>
    </div>
  );
};

export default Layout;
