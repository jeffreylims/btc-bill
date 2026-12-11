import { Check } from 'lucide-react';

import type { ChainConfig, ChainKey } from '@shared/api.interface';
import { cn } from '@/lib/utils';

interface ChainIconProps {
  chain: ChainKey;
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

  if (chain === 'gram') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <path
          d="M12 3 21 9.5 12 21 3 9.5 12 3Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M3.6 9.5h16.8M12 3v18"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (chain === 'tron') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <path
          d="M5 4.5 19 6l-7 13.5L5 4.5Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="m5 4.5 7.6 4.9L19 6M12.6 9.4 12 19.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (chain === 'sol') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className={className}
      >
        <path d="M7 5h12l-2.5 2.6H4.5L7 5Z" />
        <path d="M4.5 10.7h12L19 13.3H7l-2.5-2.6Z" fillOpacity=".7" />
        <path d="M7 16.4h12L16.5 19h-12L7 16.4Z" />
      </svg>
    );
  }

  if (chain === 'bsc') {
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
  }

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
        r="8.5"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M8.2 12h7.6M12 8.2v7.6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
};

interface ChainSelectorProps {
  chains: ChainConfig[];
  value: ChainKey;
  onChange: (chain: ChainKey) => void;
}

const ChainSelector = ({
  chains,
  value,
  onChange,
}: ChainSelectorProps) => (
  <div
    role="radiogroup"
    aria-label="选择区块链"
    className="flex flex-wrap gap-1.5"
  >
    {chains.map((option: ChainConfig) => {
      const chainId = option.key;
      const selected = chainId === value;
      return (
        <button
          key={chainId}
          type="button"
          role="radio"
          aria-checked={selected}
          aria-label={`${option.name}（${option.fullName}，${option.symbol}）`}
          onClick={() => onChange(chainId)}
          title={`${option.name}（${option.fullName}，${option.symbol}）`}
          className={cn(
            'flex min-h-9 shrink-0 items-center gap-2 rounded-[4px] border px-3 py-1.5 text-left transition-colors duration-200',
            'focus-visible:outline-none focus-visible:ring-[2px] focus-visible:ring-ring/25',
            selected
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground',
          )}
        >
          <ChainIcon
            chain={chainId}
            className={cn(
              'size-4 shrink-0',
              selected ? 'text-primary-foreground' : 'text-muted-foreground',
            )}
          />
          <span className="text-[12px] font-semibold leading-none">
            {option.name}
          </span>
          <span
            className={cn(
              'tnum text-[11px] leading-none',
              selected ? 'text-primary-foreground/70' : 'text-muted-foreground/80',
            )}
          >
            {option.symbol}
          </span>
          {selected ? (
            <Check className="size-4 text-primary-foreground/80" aria-hidden="true" />
          ) : null}
        </button>
      );
    })}
  </div>
);

export default ChainSelector;
