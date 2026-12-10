import { cn } from '@/lib/utils';

interface AdminRecordStatusProps {
  success: boolean;
}

const AdminRecordStatus = ({ success }: AdminRecordStatusProps) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium',
      success
        ? 'border-status-income/25 bg-status-income-soft text-status-income'
        : 'border-status-expense/25 bg-status-expense-soft text-status-expense',
    )}
  >
    <span
      className={cn(
        'size-1.5 rounded-full',
        success ? 'bg-status-income' : 'bg-status-expense',
      )}
    />
    {success ? '成功' : '失败'}
  </span>
);

export default AdminRecordStatus;
