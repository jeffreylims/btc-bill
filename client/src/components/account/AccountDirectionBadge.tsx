import type { AccountTxItem } from '@shared/api.interface';
import { BTC_DIRECTION_LABELS } from '@shared/api.interface';

import { Badge } from '@client/src/components/ui/badge';
import { cn } from '@/lib/utils';

interface AccountDirectionBadgeProps {
  tx: AccountTxItem;
  className?: string;
}

const DIRECTION_STYLES: Record<string, string> = {
  in: 'bg-status-income-soft text-status-income',
  out: 'bg-status-expense-soft text-status-expense',
  self: 'bg-status-self-soft text-status-self',
};

const AccountDirectionBadge = ({
  tx,
  className,
}: AccountDirectionBadgeProps) => {
  const isContractOnly = tx.isContractTransfer && tx.direction === null;
  return (
    <Badge
      variant="outline"
      className={cn(
        'rounded-full border-transparent px-2 py-0.5 text-[11px] font-medium',
        isContractOnly
          ? 'bg-primary/8 text-primary'
          : DIRECTION_STYLES[tx.direction ?? ''],
        tx.direction === null && !isContractOnly
          ? 'bg-secondary text-muted-foreground'
          : '',
        className,
      )}
    >
      {isContractOnly
        ? '合约/代币'
        : tx.direction === null
          ? '方向未识别'
          : BTC_DIRECTION_LABELS[tx.direction]}
    </Badge>
  );
};

export default AccountDirectionBadge;
