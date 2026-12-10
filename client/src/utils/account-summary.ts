import type {
  AccountAddressBill,
  AccountTxItem,
  BtcDirection,
} from '@shared/api.interface';
import { BTC_DIRECTION_LABELS } from '@shared/api.interface';

import {
  formatAtomic,
  formatSignedAtomic,
} from './account';

export interface AccountTotals {
  successCount: number;
  failedCount: number;
  contractCount: number;
  incomeAtomic: bigint;
  incomeCount: number;
  expenseAtomic: bigint;
  expenseCount: number;
  selfCount: number;
  selfAtomic: bigint;
  feeAtomic: bigint;
  netAtomic: bigint;
}

export function getAccountTotals(txs: AccountTxItem[]): AccountTotals {
  return txs.reduce<AccountTotals>(
    (totals: AccountTotals, tx: AccountTxItem) => {
      const income = !tx.isError && tx.direction === 'in';
      const selfTransfer = !tx.isError && tx.direction === 'self';
      const feeOnlyExpense =
        tx.direction !== 'out' &&
        tx.direction !== 'self' &&
        tx.feeBearer === 'self'
          ? BigInt(tx.feeAtomic)
          : 0n;
      const expense =
        (tx.direction === 'out' ? BigInt(tx.outflowAtomic) : 0n) +
        feeOnlyExpense;
      return {
        successCount: totals.successCount + (tx.isError ? 0 : 1),
        failedCount: totals.failedCount + (tx.isError ? 1 : 0),
        contractCount:
          totals.contractCount + (tx.isContractTransfer ? 1 : 0),
        incomeAtomic:
          totals.incomeAtomic +
          (income ? BigInt(tx.inflowAtomic) : 0n),
        incomeCount: totals.incomeCount + (income ? 1 : 0),
        expenseAtomic: totals.expenseAtomic + expense,
        expenseCount: totals.expenseCount + (expense > 0n ? 1 : 0),
        selfCount: totals.selfCount + (selfTransfer ? 1 : 0),
        selfAtomic:
          totals.selfAtomic +
          (selfTransfer ? BigInt(tx.valueAtomic) : 0n),
        feeAtomic:
          totals.feeAtomic +
          (tx.feeBearer === 'self' ? BigInt(tx.feeAtomic) : 0n),
        netAtomic: totals.netAtomic + BigInt(tx.netAtomic),
      };
    },
    {
      successCount: 0,
      failedCount: 0,
      contractCount: 0,
      incomeAtomic: 0n,
      incomeCount: 0,
      expenseAtomic: 0n,
      expenseCount: 0,
      selfCount: 0,
      selfAtomic: 0n,
      feeAtomic: 0n,
      netAtomic: 0n,
    },
  );
}

export function accountTxAmountText(
  tx: AccountTxItem,
  decimals: number,
): string {
  if (tx.direction === null) {
    return '—';
  }
  if (tx.isError && tx.direction === 'in') {
    return formatAtomic('0', decimals);
  }
  if (tx.direction === 'in') {
    return `+${formatAtomic(tx.inflowAtomic, decimals)}`;
  }
  if (tx.direction === 'out') {
    return `-${formatAtomic(tx.outflowAtomic, decimals)}`;
  }
  return formatSignedAtomic(tx.netAtomic, decimals);
}

export function accountTxAmountLabel(
  tx: AccountTxItem,
  feeLabel: string,
): string {
  if (tx.isError && tx.isContractTransfer) {
    return `合约调用失败，只扣${feeLabel}`;
  }
  if (tx.isContractTransfer && tx.direction === null) {
    return '合约/代币转账，金额未纳入';
  }
  if (tx.isError && tx.direction === 'in') {
    return '转账失败，未到账';
  }
  if (tx.isError) {
    return `转账失败，只扣${feeLabel}`;
  }
  if (tx.direction === 'in') {
    return '实际到账';
  }
  if (tx.direction === 'out') {
    return tx.isContractTransfer
      ? `合约调用，只计${feeLabel}`
      : `实际扣款（含${feeLabel}）`;
  }
  if (tx.direction === 'self') {
    return `实际净变化（只扣${feeLabel}）`;
  }
  return '金额未纳入';
}

export function accountTxAmountClass(tx: AccountTxItem): string {
  if (tx.direction === 'in' && !tx.isError) {
    return 'text-status-income';
  }
  if (tx.direction === 'out' || tx.isError) {
    return 'text-status-expense';
  }
  return 'text-muted-foreground';
}

export function describeAccountTx(
  tx: AccountTxItem,
  bill: AccountAddressBill,
): string {
  const fee = formatAtomic(tx.feeAtomic, bill.decimals);

  if (tx.isContractTransfer) {
    const parts = [
      `这笔是合约/代币转账，本版只统计 ${bill.symbol} 主币，合约内部金额未纳入。`,
    ];
    if (tx.feeBearer === 'self' && BigInt(tx.feeAtomic) > 0n) {
      parts.push(`本地址实际支付了 ${fee} ${bill.symbol} ${bill.feeLabel}。`);
    }
    if (tx.isError) {
      parts.push('交易执行失败，转账金额没有生效。');
    }
    return parts.join('');
  }

  if (tx.isError) {
    return tx.direction === 'out' || tx.direction === 'self'
      ? `这笔交易执行失败，转账金额没有生效，但本地址仍支付了 ${fee} ${bill.symbol} ${bill.feeLabel}。`
      : `这笔交易执行失败，转账金额没有到账，${bill.feeLabel}由发送方支付。`;
  }

  if (tx.direction === 'in') {
    return `收到 ${formatAtomic(
      tx.inflowAtomic,
      bill.decimals,
    )} ${bill.symbol}，${bill.feeLabel}由发送方支付。`;
  }

  if (tx.direction === 'out') {
    return `转出 ${formatAtomic(
      tx.valueAtomic,
      bill.decimals,
    )} ${bill.symbol}，另付${bill.feeLabel} ${fee} ${
      bill.symbol
    }，共扣 ${formatAtomic(
      tx.outflowAtomic,
      bill.decimals,
    )} ${bill.symbol}。`;
  }

  if (tx.direction === 'self') {
    return `资金转回本地址，本金不变，实际只付${bill.feeLabel} ${fee} ${bill.symbol}。`;
  }

  return '这笔交易没有可识别的原生主币收付，金额未纳入合计。';
}

export function accountFeeOwnerText(
  tx: AccountTxItem,
  feeLabel: string,
): string {
  if (tx.feeBearer === 'self') {
    return `本地址支付${feeLabel}`;
  }
  if (tx.feeBearer === 'counterparty') {
    return '发送方支付';
  }
  return '—';
}

export function accountFeeDetailText(
  tx: AccountTxItem,
  bill: AccountAddressBill,
): string | null {
  if (!tx.feeParts || tx.feeParts.length === 0) {
    return null;
  }
  return tx.feeParts
    .map(
      (part) =>
        `${part.label} ${formatAtomic(part.atomic, bill.decimals)} ${
          bill.symbol
        }`,
    )
    .join(' · ');
}

export function accountConfirmationText(confirmations: number): string {
  return `${confirmations.toLocaleString('zh-CN')} 次确认`;
}

export function accountDirectionText(tx: AccountTxItem): string {
  if (tx.direction === null) {
    return '未识别';
  }
  const label = BTC_DIRECTION_LABELS[tx.direction as BtcDirection];
  return tx.isError ? `${label}（失败）` : label;
}

export function accountStatusText(tx: AccountTxItem): string {
  return tx.isError ? '交易失败' : '交易成功';
}
