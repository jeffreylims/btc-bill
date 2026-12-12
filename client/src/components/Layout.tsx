import { Link, NavLink, Outlet } from 'react-router-dom';

import BrandMark from '@client/src/components/BrandMark';
import { COFFEE_URL } from '@client/src/lib/support';

const Layout = () => {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur-xl">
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
          <div className="flex items-center gap-3">
            <nav className="flex items-center gap-4 text-[12px]">
              <NavLink
                to="/explorer"
                className={({ isActive }) =>
                  isActive
                    ? 'text-primary'
                    : 'text-muted-foreground transition-colors hover:text-foreground'
                }
              >
                区块浏览器
              </NavLink>
            </nav>
            <span className="hidden items-center gap-2 rounded-full bg-card px-3.5 py-1.5 text-[11px] text-muted-foreground shadow-xs sm:inline-flex">
              <span className="size-1.5 rounded-full bg-status-income" />
              公开链上数据
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1120px] flex-1 px-5 pb-16 pt-7 md:px-8 md:pt-9">
        <Outlet />
      </main>

      <footer className="mx-auto w-full max-w-[1120px] px-5 md:px-8">
        <div className="flex flex-col gap-2 border-t border-border/70 py-6 text-[11px] leading-5 text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            数据来源：mempool.space / blockstream.info / Routescan / TronGrid /
            Solana 公共 RPC / TonCenter / Etherscan 兼容接口（BSC）
          </p>
          <nav
            aria-label="站点信息"
            className="flex flex-wrap items-center gap-x-4 gap-y-1"
          >
            <Link className="hover:text-foreground" to="/privacy">
              隐私政策
            </Link>
            <Link className="hover:text-foreground" to="/terms">
              免责声明
            </Link>
            <Link className="hover:text-foreground" to="/disclaimer">
              账单口径
            </Link>
            <a
              className="hover:text-foreground"
              href={COFFEE_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              请喝咖啡
            </a>
            <span>只陈述链上已发生的记录</span>
          </nav>
        </div>
      </footer>
    </div>
  );
};

export default Layout;
