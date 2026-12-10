import type {
  AccountMonthlySummary,
  AccountTxItem,
} from '@shared/api.interface';

interface MonthBucket {
  txCount: number;
  failedCount: number;
  incomeAtomic: bigint;
  expenseAtomic: bigint;
  selfCount: number;
  selfAtomic: bigint;
  feeAtomic: bigint;
  netAtomic: bigint;
}

const MONTH_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
});

export function formatShanghaiMonth(unixSeconds: number): string {
  const parts = MONTH_FORMATTER.formatToParts(
    new Date(unixSeconds * 1000),
  );
  const year = parts.find((part) => part.type === 'year')?.value ?? '';
  const month = parts.find((part) => part.type === 'month')?.value ?? '';
  return `${year}-${month}`;
}

export function summarizeAccountMonths(
  txs: AccountTxItem[],
): AccountMonthlySummary[] {
  const buckets = new Map<string, MonthBucket>();

  for (const tx of txs) {
    const month = formatShanghaiMonth(tx.blockTime);
    const bucket = buckets.get(month) ?? {
      txCount: 0,
      failedCount: 0,
      incomeAtomic: 0n,
      expenseAtomic: 0n,
      selfCount: 0,
      selfAtomic: 0n,
      feeAtomic: 0n,
      netAtomic: 0n,
    };

    if (tx.isError) {
      bucket.failedCount += 1;
    } else {
      bucket.txCount += 1;
    }

    if (tx.feeBearer === 'self') {
      bucket.feeAtomic += BigInt(tx.feeAtomic);
    }

    if (!tx.isError && tx.direction === 'in') {
      bucket.incomeAtomic += BigInt(tx.inflowAtomic);
    }
    if (tx.direction === 'out') {
      bucket.expenseAtomic += BigInt(tx.outflowAtomic);
    } else if (tx.direction !== 'self' && tx.feeBearer === 'self') {
      bucket.expenseAtomic += BigInt(tx.feeAtomic);
    }
    if (!tx.isError && tx.direction === 'self') {
      bucket.selfCount += 1;
      bucket.selfAtomic += BigInt(tx.valueAtomic);
    }

    bucket.netAtomic += BigInt(tx.netAtomic);
    buckets.set(month, bucket);
  }

  return Array.from(buckets.entries())
    .sort(
      (
        [a]: [string, MonthBucket],
        [b]: [string, MonthBucket],
      ) => b.localeCompare(a),
    )
    .map(([month, bucket]: [string, MonthBucket]) => ({
      month,
      txCount: bucket.txCount,
      failedCount: bucket.failedCount,
      incomeAtomic: bucket.incomeAtomic.toString(),
      expenseAtomic: bucket.expenseAtomic.toString(),
      selfCount: bucket.selfCount,
      selfAtomic: bucket.selfAtomic.toString(),
      feeAtomic: bucket.feeAtomic.toString(),
      netAtomic: bucket.netAtomic.toString(),
    }));
}
