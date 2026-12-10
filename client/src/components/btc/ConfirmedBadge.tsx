import { Badge } from '@client/src/components/ui/badge';
import { cn } from '@/lib/utils';

interface ConfirmedBadgeProps {
  confirmed: boolean;
  className?: string;
}

const ConfirmedBadge = ({ confirmed, className }: ConfirmedBadgeProps) => (
  <Badge
    variant="outline"
    className={cn(
      'rounded px-1.5 py-0 text-[11px] font-medium',
      confirmed
        ? 'border-status-income/25 bg-status-income-soft text-status-income'
        : 'border-status-pending/30 bg-status-pending-soft text-status-pending',
      className,
    )}
  >
    {confirmed ? '已确认' : '待打包'}
  </Badge>
);

export default ConfirmedBadge;
