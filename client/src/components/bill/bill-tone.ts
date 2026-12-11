import type { ViewTone } from '@shared/api.interface';

export const toneTextClass: Record<ViewTone, string> = {
  income: 'text-status-income',
  expense: 'text-status-expense',
  self: 'text-status-self',
  pending: 'text-status-pending',
  primary: 'text-primary',
  neutral: 'text-foreground',
};

export const toneBorderClass: Record<ViewTone, string> = {
  income: 'border-status-income/40',
  expense: 'border-status-expense/30',
  self: 'border-status-self/30',
  pending: 'border-status-pending/30',
  primary: 'border-primary/40',
  neutral: 'border-border',
};
