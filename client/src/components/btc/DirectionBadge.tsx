import { Badge } from '@client/src/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  BTC_DIRECTION_LABELS,
  type BtcDirection,
} from '@shared/api.interface';

const DIRECTION_STYLES: Record<BtcDirection, string> = {
  in: 'border-status-income/25 bg-status-income-soft text-status-income',
  out: 'border-status-expense/25 bg-status-expense-soft text-status-expense',
  self: 'border-status-self/25 bg-status-self-soft text-status-self',
};

interface DirectionBadgeProps {
  direction: BtcDirection;
  className?: string;
}

const DirectionBadge = ({ direction, className }: DirectionBadgeProps) => (
  <Badge
    variant="outline"
    className={cn(
      'rounded px-1.5 py-0 text-[11px] font-medium',
      DIRECTION_STYLES[direction],
      className,
    )}
  >
    {BTC_DIRECTION_LABELS[direction]}
  </Badge>
);

export default DirectionBadge;
