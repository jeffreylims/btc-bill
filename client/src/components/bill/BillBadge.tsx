import type { ViewBadge } from '@shared/api.interface';
import { cn } from '@/lib/utils';

import { toneSoftClass } from './bill-tone';

interface BillBadgeProps {
  badge: ViewBadge;
}

const BillBadge = ({ badge }: BillBadgeProps) => (
  <span
    className={cn(
      'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium',
      toneSoftClass[badge.tone],
    )}
  >
    {badge.label}
  </span>
);

export default BillBadge;
