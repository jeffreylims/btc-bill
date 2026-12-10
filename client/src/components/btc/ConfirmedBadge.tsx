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
      'rounded-full border-transparent px-2 py-0.5 text-[11px] font-medium',
      confirmed
        ? 'border-transparent bg-status-income-soft text-status-income'
        : 'border-transparent bg-status-pending-soft text-status-pending',
      className,
    )}
  >
    {confirmed ? '已确认' : '待打包'}
  </Badge>
);

export default ConfirmedBadge;
