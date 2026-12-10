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
      'rounded px-1.5 py-0 text-[11px] font-medium',
      tx.isError
        ? 'border-status-expense/25 bg-status-expense-soft text-status-expense'
        : 'border-status-income/25 bg-status-income-soft text-status-income',
      className,
    )}
  >
    {tx.isError ? '交易失败' : '交易成功'}
  </Badge>
);

export default AccountStatusBadge;
