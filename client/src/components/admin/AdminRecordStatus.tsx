import { cn } from '@/lib/utils';

interface AdminRecordStatusProps {
  success: boolean;
}

const AdminRecordStatus = ({ success }: AdminRecordStatusProps) => (
  <span
    className={cn(
      'inline-flex h-[22px] items-center gap-1.5 rounded-full px-2 text-[11px] font-medium',
      success
        ? 'bg-status-income-soft text-status-income'
        : 'bg-status-expense-soft text-status-expense',
    )}
  >
    <span
      className={cn(
        'size-1.5 rounded-full',
        success ? 'bg-status-income' : 'bg-status-expense',
      )}
      aria-hidden="true"
    />
    {success ? '成功' : '失败'}
  </span>
);

export default AdminRecordStatus;
