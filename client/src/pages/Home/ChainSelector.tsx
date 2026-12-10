import { Check } from 'lucide-react';

import { cn } from '@/lib/utils';

export type HomeChain = 'btc' | 'eth' | 'bsc';

export interface HomeChainOption {
  id: HomeChain;
  name: string;
  symbol: string;
  fullName: string;
  addressLabel: string;
  placeholder: string;
  eyebrow: string;
  intro: string;
}

export const HOME_CHAIN_ORDER: HomeChain[] = ['btc', 'eth', 'bsc'];

export const HOME_CHAIN_OPTIONS: Record<HomeChain, HomeChainOption> = {
  btc: {
    id: 'btc',
    name: '比特币',
    symbol: 'BTC',
    fullName: 'Bitcoin',
    addressLabel: 'BTC 地址',
    placeholder: '粘贴 1 / 3 / bc1 开头的地址',
    eyebrow: 'BTC 主网 · 帮你看懂一笔转账',
    intro:
      '输入一个 BTC 地址，先告诉你最近一笔成没成功，再把这段时间收了多少、花了多少、每笔手续费扣了多少拆开写清楚。',
  },
  eth: {
    id: 'eth',
    name: '以太坊',
    symbol: 'ETH',
    fullName: 'Ethereum',
    addressLabel: 'ETH 地址',
    placeholder: '该链查询暂未开放',
    eyebrow: 'ETH 主网 · 查询暂未开放',
    intro: '以太坊查询暂未开放，当前仅支持 BTC 地址。',
  },
  bsc: {
    id: 'bsc',
    name: '币安链',
    symbol: 'BSC',
    fullName: 'BNB Smart Chain',
    addressLabel: 'BSC 地址',
    placeholder: '该链查询暂未开放',
    eyebrow: 'BSC 主网 · 查询暂未开放',
    intro: '币安链查询暂未开放，当前仅支持 BTC 地址。',
  },
};

interface ChainIconProps {
  chain: HomeChain;
  className?: string;
}

const ChainIcon = ({ chain, className }: ChainIconProps) => {
  if (chain === 'btc') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <circle
          cx="12"
          cy="12"
          r="9.25"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M9 7.5h4.2a2.25 2.25 0 0 1 0 4.5H9h4.7a2.25 2.25 0 0 1 0 4.5H9V7.5Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M10.8 5.6v1.9M13 5.6v1.9M10.8 16.5v1.9M13 16.5v1.9"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (chain === 'eth') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <path
          d="M12 2.6 5.9 12.5 12 16.2l6.1-3.7L12 2.6Z"
          fill="currentColor"
          fillOpacity=".85"
        />
        <path
          d="m12 17.6-6.1-3.8L12 21.4l6.1-7.6-6.1 3.8Z"
          fill="currentColor"
          fillOpacity=".55"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="m12 2.6 3.1 3.1L12 8.8 8.9 5.7 12 2.6Z" />
      <path d="m6.1 8.5 3.1 3.1-3.1 3.1L3 11.6l3.1-3.1Z" />
      <path d="m17.9 8.5 3.1 3.1-3.1 3.1-3.1-3.1 3.1-3.1Z" />
      <path d="m12 14.4 3.1 3.1L12 20.6l-3.1-3.1 3.1-3.1Z" />
      <path
        d="m12 8.8 3.1 3.1-3.1 3.1-3.1-3.1L12 8.8Z"
        fillOpacity=".65"
      />
    </svg>
  );
};

interface ChainSelectorProps {
  value: HomeChain;
  onChange: (chain: HomeChain) => void;
}

const ChainSelector = ({ value, onChange }: ChainSelectorProps) => (
  <div
    role="radiogroup"
    aria-label="选择区块链"
    className="grid grid-cols-3 gap-2"
  >
    {HOME_CHAIN_ORDER.map((chainId: HomeChain) => {
      const option = HOME_CHAIN_OPTIONS[chainId];
      const selected = chainId === value;
      return (
        <button
          key={chainId}
          type="button"
          role="radio"
          aria-checked={selected}
          aria-label={`${option.name}（${option.fullName}，${option.symbol}）`}
          onClick={() => onChange(chainId)}
          className={cn(
            'relative flex min-h-[54px] items-center gap-2 rounded-md border px-2.5 py-2 text-left transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
            selected
              ? 'border-primary bg-primary/10 text-foreground shadow-sm'
              : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:bg-primary/5 hover:text-foreground',
          )}
        >
          {selected ? (
            <Check
              className="absolute right-2 top-2 size-3.5 text-primary"
              aria-hidden="true"
            />
          ) : null}
          <ChainIcon
            chain={chainId}
            className={cn(
              'size-6 shrink-0',
              selected ? 'text-primary' : 'text-muted-foreground',
            )}
          />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[12px] font-medium">
              {option.name}
            </span>
            <span className="tnum mt-0.5 block text-[10px]">
              {option.symbol}
            </span>
          </span>
        </button>
      );
    })}
  </div>
);

export default ChainSelector;
