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
import { fetchChainBill, getChainErrorMessage } from '@client/src/api/btc';
import { checkBtcAddress } from '@client/src/utils/btc';
import { checkEthAddress } from '@client/src/utils/eth';
import {
  checkSolanaAddress,
  checkTronAddress,
} from '@client/src/utils/account';
import type { ChainConfig, ChainKey } from '@shared/api.interface';

import ChainSelector from './ChainSelector';

const detectChainByPrefix = (
  value: string,
  chains: ChainConfig[],
  currentKey: ChainKey,
): ChainKey | null => {
  const normalized = value.trim().toLowerCase();
  const currentChain = chains.find(
    (chain: ChainConfig) => chain.key === currentKey,
  );
  if (
    currentChain?.autoDetectPrefixes.some((prefix: string) =>
      normalized.startsWith(prefix.toLowerCase()),
    )
  ) {
    return currentKey;
  }
  for (const chain of chains) {
    const matched = chain.autoDetectPrefixes.some((prefix: string) =>
      normalized.startsWith(prefix.toLowerCase()),
    );
    if (matched) {
      return chain.key;
    }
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

interface HomeContentProps {
  chains: ChainConfig[];
}

const HomeContent = ({ chains }: HomeContentProps) => {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const manualChainSelectedRef = useRef(false);
  const [selectedChain, setSelectedChain] = useState<ChainKey | null>(null);
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const defaultChain =
    chains.find((chain: ChainConfig) => chain.available) ?? chains[0];
  if (!defaultChain) {
    return null;
  }
  const activeChain =
    chains.find((chain: ChainConfig) => chain.key === selectedChain) ??
    defaultChain;
  const availableSymbols = chains
    .filter((chain: ChainConfig) => chain.available)
    .map((chain: ChainConfig) => chain.symbol)
    .join(' / ');

  const queryUnavailableChain = async (value: string): Promise<void> => {
    const trimmed = value.trim();
    if (!trimmed) {
      setError(activeChain.unavailableMessage);
      inputRef.current?.focus();
      return;
    }
    setIsSubmitting(true);
    try {
      await fetchChainBill(activeChain.key, trimmed);
      setError(activeChain.unavailableMessage);
    } catch (errorResponse: unknown) {
      setError(
        getChainErrorMessage(
          errorResponse,
          activeChain.unavailableMessage,
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const queryBtcBill = (value: string): void => {
    const check = checkBtcAddress(value);
    if (check.ok === false) {
      setError(check.message);
      inputRef.current?.focus();
      return;
    }
    if (activeChain.billPathTemplate === null) {
      setError(activeChain.unavailableMessage);
      return;
    }
    setError('');
    navigate(
      activeChain.billPathTemplate.replace(
        ':address',
        encodeURIComponent(check.parsed.normalized),
      ),
    );
  };

  const queryEthBill = (value: string): void => {
    const check = checkEthAddress(value);
    if (check.ok === false) {
      setError(check.message);
      inputRef.current?.focus();
      return;
    }
    if (activeChain.billPathTemplate === null) {
      setError(activeChain.unavailableMessage);
      return;
    }
    setError('');
    navigate(
      activeChain.billPathTemplate.replace(
        ':address',
        encodeURIComponent(check.address),
      ),
    );
  };

  const queryAccountBill = (
    value: string,
    chain: 'tron' | 'sol',
  ): void => {
    const check =
      chain === 'tron' ? checkTronAddress(value) : checkSolanaAddress(value);
    if (check.ok === false) {
      setError(check.message);
      inputRef.current?.focus();
      return;
    }
    if (activeChain.billPathTemplate === null) {
      setError(activeChain.unavailableMessage);
      return;
    }
    setError('');
    navigate(
      activeChain.billPathTemplate.replace(
        ':address',
        encodeURIComponent(check.address),
      ),
    );
  };

  const queryChainBill = async (value: string): Promise<void> => {
    if (!activeChain.available) {
      await queryUnavailableChain(value);
      return;
    }
    if (activeChain.key === 'btc') {
      queryBtcBill(value);
      return;
    }
    if (activeChain.key === 'eth') {
      queryEthBill(value);
      return;
    }
    if (activeChain.key === 'tron') {
      queryAccountBill(value, 'tron');
      return;
    }
    if (activeChain.key === 'sol') {
      queryAccountBill(value, 'sol');
      return;
    }
    setError(activeChain.unavailableMessage || '这条链暂时没有接入账单');
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    void queryChainBill(address);
  };

  const handleChainChange = (nextChain: ChainKey): void => {
    manualChainSelectedRef.current = true;
    if (nextChain === activeChain.key) {
      return;
    }
    setSelectedChain(nextChain);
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
    if (manualChainSelectedRef.current && activeChain.available) {
      return;
    }
    const detectedChain = detectChainByPrefix(
      nextAddress,
      chains,
      activeChain.key,
    );
    if (detectedChain !== null && detectedChain !== activeChain.key) {
      setSelectedChain(detectedChain);
    }
  };

  const handleAddressPaste = (
    event: ClipboardEvent<HTMLInputElement>,
  ): void => {
    const pastedAddress = event.clipboardData.getData('text').trim();
    if (!pastedAddress) {
      return;
    }
    const detectedChain = detectChainByPrefix(
      pastedAddress,
      chains,
      activeChain.key,
    );
    if (detectedChain === null || detectedChain === activeChain.key) {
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
    setSelectedChain(detectedChain);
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
                  {availableSymbols
                    ? `当前仅 ${availableSymbols} 可查询`
                    : '暂无可查询链'}
                </p>
              </div>
              <ChainSelector
                chains={chains}
                value={activeChain.key}
                onChange={handleChainChange}
              />
            </div>
            <form onSubmit={handleSubmit} noValidate>
              <label
                htmlFor="chain-address"
                className="mb-2 block text-xs font-medium text-foreground"
              >
                {activeChain.addressLabel}
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative min-w-0 flex-1">
                  <Wallet className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="chain-address"
                    ref={inputRef}
                    value={address}
                    onChange={handleAddressChange}
                    onPaste={handleAddressPaste}
                    placeholder={activeChain.placeholder}
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={activeChain.available && error !== ''}
                    aria-describedby={
                      error
                        ? 'chain-address-error'
                        : !activeChain.available
                          ? 'chain-address-format'
                          : undefined
                    }
                    className={cn(
                      'tnum h-10 pl-9 text-[13px]',
                      !activeChain.available &&
                        'bg-muted/40 text-muted-foreground',
                    )}
                  />
                </div>
                <Button
                  type="submit"
                  size="lg"
                  className="shrink-0"
                  disabled={isSubmitting}
                  variant={activeChain.available ? 'default' : 'secondary'}
                >
                  {activeChain.submitLabel}
                  <ArrowRight />
                </Button>
              </div>

              {error ? (
                <p
                  id="chain-address-error"
                  className="mt-2 text-xs leading-5 text-destructive"
                >
                  {error}
                </p>
              ) : null}
            </form>

            {activeChain.available ? (
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                {activeChain.addressHints.map((hint) => (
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
                {activeChain.exampleAddress ? (
                  <button
                    type="button"
                    onClick={() =>
                      void queryChainBill(activeChain.exampleAddress ?? '')
                    }
                    className="ml-auto text-[11px] font-medium text-primary underline-offset-4 hover:underline"
                  >
                    试用示例地址
                  </button>
                ) : null}
              </div>
            ) : (
              <p
                id="chain-address-format"
                className="mt-3 flex items-start gap-1.5 text-[11px] leading-5 text-muted-foreground"
              >
                <Info className="mt-0.5 size-3.5 shrink-0 text-primary" />
                <span>
                  {activeChain.addressFormat}
                  {activeChain.unavailableMessage
                    ? ` ${activeChain.unavailableMessage}`
                    : ''}
                </span>
              </p>
            )}
          </div>

          <div className="mt-4 flex items-start gap-3 rounded-lg border border-border bg-card p-4">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" />
            <div className="space-y-1.5 text-xs leading-6 text-muted-foreground">
              <p className="font-medium text-foreground">
                先说清楚能看到什么
              </p>
              {activeChain.scopeNotes.map((note: string, index: number) => (
                <p key={`${activeChain.key}-scope-${index}`}>{note}</p>
              ))}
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
              金额按各链最小单位换算：BTC / ETH 保留 8 位，TRON 6 位，Solana 9 位。
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default HomeContent;
