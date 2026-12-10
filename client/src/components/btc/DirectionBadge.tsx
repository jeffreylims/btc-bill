import { Badge } from '@client/src/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  BTC_DIRECTION_LABELS,
  type BtcDirection,
} from '@shared/api.interface';

const DIRECTION_STYLES: Record<BtcDirection, string> = {
  in: 'bg-status-income-soft text-status-income',
  out: 'bg-status-expense-soft text-status-expense',
  self: 'bg-status-self-soft text-status-self',
};

interface DirectionBadgeProps {
  direction: BtcDirection;
  isCoinbase?: boolean;
  isSpecialInflow?: boolean;
  className?: string;
}

const DirectionBadge = ({
  direction,
  isCoinbase = false,
  isSpecialInflow = false,
  className,
}: DirectionBadgeProps) => (
  <Badge
    variant="outline"
    className={cn(
      'rounded-full border-transparent px-2 py-0.5 text-[11px] font-medium',
      isCoinbase || isSpecialInflow
        ? 'border-transparent bg-primary/8 text-primary'
        : DIRECTION_STYLES[direction],
      className,
    )}
  >
    {isCoinbase
      ? '系统奖励'
      : isSpecialInflow
        ? '特殊转入'
        : BTC_DIRECTION_LABELS[direction]}
  </Badge>
);

export default DirectionBadge;
