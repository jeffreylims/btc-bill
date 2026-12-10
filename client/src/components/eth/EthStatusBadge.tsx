import { CircleAlert, CircleCheck } from 'lucide-react';

import { cn } from '@/lib/utils';

interface EthStatusBadgeProps {
  isError: boolean;
  className?: string;
}

const EthStatusBadge = ({ isError, className }: EthStatusBadgeProps) => (
  <span
    aria-label={isError ? '交易失败' : '交易成功'}
    className={cn(
      'inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[10px] font-medium leading-none',
      isError
        ? 'border-destructive/30 bg-destructive/10 text-destructive'
        : 'border-status-income/30 bg-status-income/10 text-status-income',
      className,
    )}
  >
    {isError ? (
      <CircleAlert className="size-3" aria-hidden="true" />
    ) : (
      <CircleCheck className="size-3" aria-hidden="true" />
    )}
    {isError ? '失败' : '交易成功'}
  </span>
);

export default EthStatusBadge;
