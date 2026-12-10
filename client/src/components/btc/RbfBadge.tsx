import { Badge } from '@client/src/components/ui/badge';
import { cn } from '@/lib/utils';

interface RbfBadgeProps {
  rbfSignaled: boolean;
  className?: string;
}

const RbfBadge = ({ rbfSignaled, className }: RbfBadgeProps) => {
  if (!rbfSignaled) {
    return null;
  }
  return (
    <Badge
      variant="outline"
      className={cn(
        'rounded border-status-pending/30 bg-status-pending-soft px-1.5 py-0 text-[11px] font-medium text-status-pending',
        className,
      )}
    >
      可被替换
    </Badge>
  );
};

export default RbfBadge;
