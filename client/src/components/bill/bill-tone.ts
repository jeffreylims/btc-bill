import type { ViewTone } from '@shared/api.interface';

export const toneTextClass: Record<ViewTone, string> = {
  income: 'text-status-income',
  expense: 'text-status-expense',
  self: 'text-status-self',
  pending: 'text-status-pending',
  primary: 'text-primary',
  neutral: 'text-foreground',
};

export const toneSoftClass: Record<ViewTone, string> = {
  income: 'bg-status-income/10 text-status-income',
  expense: 'bg-status-expense/10 text-status-expense',
  self: 'bg-status-self/10 text-status-self',
  pending: 'bg-status-pending/10 text-status-pending',
  primary: 'bg-primary/10 text-primary',
  neutral: 'bg-secondary text-muted-foreground',
};
