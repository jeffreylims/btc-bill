import type { AccountTxItem } from '@shared/api.interface';

import { Badge } from '@client/src/components/ui/badge';
import { cn } from '@/lib/utils';

interface AccountStatusBadgeProps {
  tx: AccountTxItem;
  className?: string;
}

const AccountStatusBadge = ({ tx, className }: AccountStatusBadgeProps) => (
  <Badge
    variant="outline"
    className={cn(
      'rounded-full border-transparent px-2 py-0.5 text-[11px] font-medium',
      tx.isError
        ? 'bg-status-expense-soft text-status-expense'
        : 'bg-status-income-soft text-status-income',
      className,
    )}
  >
    {tx.isError ? '交易失败' : '交易成功'}
  </Badge>
);

export default AccountStatusBadge;
