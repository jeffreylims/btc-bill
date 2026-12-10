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
        'rounded-full border-transparent bg-status-pending-soft px-2 py-0.5 text-[11px] font-medium text-status-pending',
        className,
      )}
    >
      可被替换
    </Badge>
  );
};

export default RbfBadge;
