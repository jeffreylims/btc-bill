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
import { fetchBillView, getChainErrorMessage } from '@client/src/api/btc';
import { checkBtcAddress } from '@shared/btc-address';
import { checkEthAddress } from '@shared/eth-address';
import { checkSolanaAddress } from '@shared/solana-address';
import { checkTronAddress } from '@shared/tron-address';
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
    title: '这笔转账发生了什么',
    description:
      '最近一笔是已确认、还在排队，还是根本没有发出，一眼先看到。',
  },
  {
    icon: ArrowLeftRight,
    title: '收了多少、花了多少',
    description:
      '先给本批合计，再按月份拆开，逐笔写清金额与费用。',
  },
  {
    icon: ListOrdered,
    title: '每笔手续费多少',
    description:
      '逐笔写清金额、费用由谁承担，以及这笔交易是否失败。',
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
      await fetchBillView(activeChain.key, trimmed);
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
    <div className="rise mx-auto w-full max-w-[980px] pb-4">
      <section>
        <div className="flex items-center gap-2.5">
          <span className="size-1.5 rounded-full bg-primary" />
          <p className="text-[11px] font-semibold tracking-[0.14em] text-primary">
            {activeChain.eyebrow}
          </p>
        </div>

        <h1 className="font-display mt-5 max-w-[760px] text-[39px] font-semibold leading-[1.08] md:text-[56px]">
          打钱之前，
          <br />
          <span className="text-primary">先把地址看懂。</span>
        </h1>
        <p className="mt-5 max-w-[620px] text-[15px] leading-7 text-muted-foreground md:text-base">
          {activeChain.intro}
        </p>

        <div className="surface-float mt-9 p-4 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <p className="eyebrow">选择网络</p>
            <p className="text-[11px] text-muted-foreground">
              {availableSymbols
                ? `当前可查询 ${availableSymbols}`
                : '暂无可查询链'}
            </p>
          </div>

          <div className="mt-3.5">
            <ChainSelector
              chains={chains}
              value={activeChain.key}
              onChange={handleChainChange}
            />
          </div>

          <form className="mt-5" onSubmit={handleSubmit} noValidate>
            <label
              htmlFor="chain-address"
              className="mb-2 block px-1 text-xs font-medium text-foreground"
            >
              {activeChain.addressLabel}
            </label>
            <div className="flex flex-col gap-2 rounded-[20px] bg-secondary/80 p-2 sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1">
                <Wallet className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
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
                    'tnum h-12 rounded-[15px] bg-transparent pl-11 pr-4 text-[13px] shadow-none hover:bg-transparent focus-visible:bg-card',
                    !activeChain.available &&
                      'text-muted-foreground',
                  )}
                />
              </div>
              <Button
                type="submit"
                size="lg"
                className="h-12 shrink-0 rounded-[15px] px-6"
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
                className="mt-2.5 px-2 text-xs leading-5 text-destructive"
              >
                {error}
              </p>
            ) : null}
          </form>

          {activeChain.available ? (
            <div className="mt-4 flex flex-wrap items-center gap-2 px-1">
              {activeChain.addressHints.map((hint) => (
                <span
                  key={hint.prefix}
                  className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-[11px] text-muted-foreground"
                >
                  <b className="tnum font-semibold text-foreground">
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
              className="mt-4 flex items-start gap-2 px-1 text-[11px] leading-5 text-muted-foreground"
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

        <div className="mt-10 grid gap-7 border-t border-border/70 pt-8 sm:grid-cols-3 sm:gap-6">
          {CHECK_PARTS.map((part, index) => (
            <div key={part.title} className="flex gap-3.5 sm:block">
              <span className="tnum flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-secondary text-[11px] font-semibold text-primary sm:mb-4">
                0{index + 1}
              </span>
              <div>
                <p className="flex items-center gap-1.5 text-[13px] font-semibold">
                  <part.icon className="size-3.5 text-primary" />
                  {part.title}
                </p>
                <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                  {part.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-8 flex items-start gap-3 rounded-[18px] bg-secondary/70 px-4 py-4">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" />
          <div className="space-y-1.5 text-[11px] leading-5 text-muted-foreground">
            <p className="text-xs font-medium text-foreground">
              先说清楚能看到什么
            </p>
            {activeChain.scopeNotes.map((note: string, index: number) => (
              <p key={`${activeChain.key}-scope-${index}`}>{note}</p>
            ))}
            <p className="flex items-center gap-1.5 pt-1">
              <Download className="size-3.5 shrink-0" />
              账单可复制文本，也能导出 CSV 用 Excel 打开、存档。
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomeContent;
