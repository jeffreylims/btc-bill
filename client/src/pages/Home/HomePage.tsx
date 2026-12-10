import type { ChangeEvent, ClipboardEvent, FormEvent } from 'react';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  Clock,
  Download,
  Info,
  ListOrdered,
  Wallet,
} from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { cn } from '@client/src/lib/utils';
import { checkBtcAddress } from '@client/src/utils/btc';

import ChainSelector, {
  HOME_CHAIN_OPTIONS,
  type HomeChain,
} from './ChainSelector';

const EXAMPLE_ADDRESS = 'bc1qzmtn0q92ayejt2hpffvlktcpmyy7vvsd06sefu';

const ADDRESS_HINTS: { prefix: string; label: string }[] = [
  { prefix: '1', label: '开头 · 老格式' },
  { prefix: '3', label: '开头 · 兼容格式' },
  { prefix: 'bc1', label: '开头 · 新格式' },
];

const detectChainByPrefix = (value: string): HomeChain | null => {
  const normalized = value.trim().toLowerCase();
  if (normalized.startsWith('0x')) {
    return 'eth';
  }
  if (
    normalized.startsWith('1') ||
    normalized.startsWith('3') ||
    normalized.startsWith('bc1')
  ) {
    return 'btc';
  }
  return null;
};

const CHECK_PARTS = [
  {
    icon: Clock,
    title: '这笔钱到账没有',
    description:
      '最近一笔是已确认、还在排队，还是根本没有发出，一眼先看到。',
  },
  {
    icon: ArrowLeftRight,
    title: '收了多少、花了多少',
    description:
      '先给本批合计，再按月份拆开；扣款写实际被扣掉的金额，含手续费。',
  },
  {
    icon: ListOrdered,
    title: '每笔手续费多少',
    description:
      '逐笔写清实际到账或扣款，以及手续费由谁承担、本地址有没有被扣。',
  },
];

const HomePage = () => {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const manualChainSelectedRef = useRef(false);
  const [chain, setChain] = useState<HomeChain>('btc');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const activeChain = HOME_CHAIN_OPTIONS[chain];
  const isBtc = chain === 'btc';

  const goToBill = (value: string): void => {
    if (!isBtc) {
      return;
    }
    const check = checkBtcAddress(value);
    if (check.ok === false) {
      setError(check.message);
      inputRef.current?.focus();
      return;
    }
    setError('');
    navigate(`/bill/${check.parsed.normalized}`);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    goToBill(address);
  };

  const handleChainChange = (nextChain: HomeChain): void => {
    manualChainSelectedRef.current = true;
    if (nextChain === chain) {
      return;
    }
    setChain(nextChain);
    setAddress('');
    setError('');
  };

  const handleAddressChange = (
    event: ChangeEvent<HTMLInputElement>,
  ): void => {
    const nextAddress = event.target.value;
    setAddress(nextAddress);
    if (error) {
      setError('');
    }
    if (manualChainSelectedRef.current) {
      return;
    }
    const detectedChain = detectChainByPrefix(nextAddress);
    if (detectedChain !== null && detectedChain !== chain) {
      setChain(detectedChain);
    }
  };

  const handleAddressPaste = (
    event: ClipboardEvent<HTMLInputElement>,
  ): void => {
    const pastedAddress = event.clipboardData.getData('text').trim();
    if (!pastedAddress) {
      return;
    }
    const detectedChain = detectChainByPrefix(pastedAddress);
    if (detectedChain === null || detectedChain === chain) {
      return;
    }
    event.preventDefault();
    const target = event.currentTarget;
    const selectionStart = target.selectionStart ?? address.length;
    const selectionEnd = target.selectionEnd ?? address.length;
    const nextAddress =
      address.slice(0, selectionStart) +
      pastedAddress +
      address.slice(selectionEnd);
    setAddress(nextAddress);
    setError('');
    setChain(detectedChain);
  };

  return (
    <div className="rise space-y-8">
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-12">
        <section>
          <div className="flex items-center gap-2.5 text-[11px] font-medium tracking-wide text-primary">
            <span className="h-px w-7 bg-primary/50" />
            {activeChain.eyebrow}
          </div>

          <h1 className="font-display mt-4 text-[28px] font-black leading-[1.25] md:text-[36px]">
            这笔钱到底
            <br className="hidden sm:block" />
            到账了没有？
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-7 text-muted-foreground">
            {activeChain.intro}
          </p>

          <div className="mt-7 rounded-lg border border-border bg-card p-4 shadow-sm md:p-5">
            <div className="mb-4 border-b border-border pb-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground">
                  选择链
                </p>
                <p className="text-[10px] text-muted-foreground">
                  当前仅 BTC 可查询
                </p>
              </div>
              <ChainSelector value={chain} onChange={handleChainChange} />
            </div>
            <form onSubmit={handleSubmit} noValidate>
              <label
                htmlFor="btc-address"
                className="mb-2 block text-xs font-medium text-foreground"
              >
                {activeChain.addressLabel}
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative min-w-0 flex-1">
                  <Wallet className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="btc-address"
                    ref={inputRef}
                    value={address}
                    onChange={handleAddressChange}
                    onPaste={handleAddressPaste}
                    placeholder={activeChain.placeholder}
                    autoComplete="off"
                    spellCheck={false}
                    aria-disabled={!isBtc}
                    aria-invalid={isBtc && error !== ''}
                    aria-describedby={
                      isBtc && error ? 'btc-address-error' : undefined
                    }
                    className={cn(
                      'tnum h-10 pl-9 text-[13px]',
                      !isBtc && 'bg-muted/40 text-muted-foreground',
                    )}
                  />
                </div>
                <Button
                  type="submit"
                  size="lg"
                  className="shrink-0"
                  disabled={!isBtc}
                >
                  {isBtc ? '查看账单' : '暂未开放'}
                  <ArrowRight />
                </Button>
              </div>

              {error ? (
                <p
                  id="btc-address-error"
                  className="mt-2 text-xs leading-5 text-destructive"
                >
                  {error}
                </p>
              ) : null}
            </form>

            {isBtc ? (
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                {ADDRESS_HINTS.map((hint) => (
                  <span
                    key={hint.prefix}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1 text-[11px] text-muted-foreground"
                  >
                    <b className="tnum font-medium text-foreground">
                      {hint.prefix}
                    </b>
                    {hint.label}
                  </span>
                ))}
                <button
                  type="button"
                  onClick={() => goToBill(EXAMPLE_ADDRESS)}
                  className="ml-auto text-[11px] font-medium text-primary underline-offset-4 hover:underline"
                >
                  试用示例地址
                </button>
              </div>
            ) : (
              <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-5 text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0 text-primary" />
                {activeChain.intro}
              </p>
            )}
          </div>

          <div className="mt-4 flex items-start gap-3 rounded-lg border border-border bg-card p-4">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" />
            <div className="space-y-1.5 text-xs leading-6 text-muted-foreground">
              <p className="font-medium text-foreground">
                先说清楚能看到什么
              </p>
              <p>
                通常只能看到最近最多 50 笔已确认交易和 50
                笔待打包交易，不是这个地址的完整历史。
              </p>
              <p>
                只统计 BTC 转账，不含铭文、BRC-20、Runes
                等代币；只列链上已经发生的事实，不判断风险，也不构成投资建议。
              </p>
            </div>
          </div>
        </section>

        <aside className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-md border border-border bg-background text-primary">
              <ListOrdered className="size-4" />
            </span>
            <h2 className="text-sm font-semibold">打开账单，先看三件事</h2>
          </div>

          <ol className="mt-5 space-y-5">
            {CHECK_PARTS.map((part, index) => (
              <li key={part.title} className="flex gap-3">
                <span className="tnum mt-0.5 text-[11px] font-medium text-primary">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div>
                  <p className="flex items-center gap-1.5 text-[13px] font-medium">
                    <part.icon className="size-3.5 text-muted-foreground" />
                    {part.title}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {part.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-6 border-t border-dashed border-border pt-4">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-foreground">
              <Download className="size-3.5 text-muted-foreground" />
              还能带走一份账单
            </p>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
              每月收付和逐笔明细可以复制成文本，也能导出 CSV 用 Excel 打开、存档。
            </p>
            <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
              金额精确到小数点后 8 位。
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default HomePage;
