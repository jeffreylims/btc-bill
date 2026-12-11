import type { ViewBadge } from '@shared/api.interface';
import { cn } from '@/lib/utils';

import { toneBorderClass, toneTextClass } from './bill-tone';

interface BillBadgeProps {
  badge: ViewBadge;
}

const BillBadge = ({ badge }: BillBadgeProps) => (
  <span
    className={cn(
      'inline-flex shrink-0 items-center whitespace-nowrap rounded-[2px] border px-1.5 py-[1px] text-[10px] leading-[1.4]',
      toneBorderClass[badge.tone],
      badge.tone === 'neutral'
        ? 'text-muted-foreground'
        : toneTextClass[badge.tone],
    )}
  >
    {badge.label}
  </span>
);

export default BillBadge;
