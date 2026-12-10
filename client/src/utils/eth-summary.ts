import type { EthTxItem } from '@shared/api.interface';
import { formatEth, formatSignedEth } from './eth';

export interface EthTotals {
  successCount: number;
  failedCount: number;
  incomeWei: bigint;
  specialInflowWei: bigint;
  specialInflowCount: number;
  expenseWei: bigint;
  selfCount: number;
  selfWei: bigint;
  gasFeeWei: bigint;
  netWei: bigint;
}

export function getEthTotals(txs: EthTxItem[]): EthTotals {
  return txs.reduce<EthTotals>(
    (totals: EthTotals, tx: EthTxItem) => {
      const ordinaryIncome =
        !tx.isError && tx.direction === 'in' && !tx.isSpecialInflow;
      const specialIncome =
        !tx.isError && tx.direction === 'in' && tx.isSpecialInflow;
      const selfTransfer = !tx.isError && tx.direction === 'self';
      return {
        successCount: totals.successCount + (tx.isError ? 0 : 1),
        failedCount: totals.failedCount + (tx.isError ? 1 : 0),
        incomeWei:
          totals.incomeWei + (ordinaryIncome ? BigInt(tx.inflowWei) : 0n),
        specialInflowWei:
          totals.specialInflowWei +
          (specialIncome ? BigInt(tx.inflowWei) : 0n),
        specialInflowCount:
          totals.specialInflowCount + (specialIncome ? 1 : 0),
        expenseWei:
          totals.expenseWei +
          (tx.direction === 'out' ? BigInt(tx.outflowWei) : 0n),
        selfCount: totals.selfCount + (selfTransfer ? 1 : 0),
        selfWei:
          totals.selfWei + (selfTransfer ? BigInt(tx.valueWei) : 0n),
        gasFeeWei:
          totals.gasFeeWei +
          (tx.feeBearer === 'self' ? BigInt(tx.gasFeeWei) : 0n),
        netWei: totals.netWei + BigInt(tx.netWei),
      };
    },
    {
      successCount: 0,
      failedCount: 0,
      incomeWei: 0n,
      specialInflowWei: 0n,
      specialInflowCount: 0,
      expenseWei: 0n,
      selfCount: 0,
      selfWei: 0n,
      gasFeeWei: 0n,
      netWei: 0n,
    },
  );
}

export function ethTxAmountText(tx: EthTxItem): string {
  if (tx.direction === 'in') {
    return `+${formatEth(tx.inflowWei)}`;
  }
  if (tx.direction === 'out') {
    return `-${formatEth(tx.outflowWei)}`;
  }
  return formatSignedEth(tx.netWei);
}

export function ethTxAmountLabel(tx: EthTxItem): string {
  if (tx.isError && tx.direction === 'in') {
    return '转账失败，未到账';
  }
  if (tx.isError) {
    return '转账失败，只扣 gas';
  }
  if (tx.direction === 'in') {
    return tx.isSpecialInflow ? '特殊转入到账' : '实际到账';
  }
  if (tx.direction === 'out') {
    return '实际扣款（含 gas）';
  }
  return '实际净变化（只扣 gas）';
}

export function ethTxAmountClass(tx: EthTxItem): string {
  if (tx.direction === 'in' && !tx.isError) {
    return 'text-status-income';
  }
  if (tx.direction === 'out' || tx.isError) {
    return 'text-status-expense';
  }
  return 'text-muted-foreground';
}

export function describeEthTx(tx: EthTxItem): string {
  if (tx.isError) {
    return tx.direction === 'out' || tx.direction === 'self'
      ? `这笔交易执行失败，转账金额没有生效，但本地址仍支付了 ${formatEth(
          tx.gasFeeWei,
        )} ETH 的 gas 费。`
      : '这笔交易执行失败，转账金额没有生效，gas 由发送方支付。';
  }
  if (tx.direction === 'in') {
    if (tx.isSpecialInflow) {
      return `收到 ${formatEth(
        tx.inflowWei,
      )} ETH 的特殊转入（带合约方法调用，如空投 / 合约派发），gas 由发送方支付。`;
    }
    return `收到 ${formatEth(tx.inflowWei)} ETH，gas 由发送方支付。`;
  }
  if (tx.direction === 'out') {
    return `转出 ${formatEth(
      tx.valueWei,
    )} ETH，另付 gas ${formatEth(tx.gasFeeWei)} ETH，共扣 ${formatEth(
      tx.outflowWei,
    )} ETH。`;
  }
  return `资金转回本地址，转账金额不变，实际只扣 gas ${formatEth(
    tx.gasFeeWei,
  )} ETH。`;
}

export function ethFeeOwnerText(tx: EthTxItem): string {
  if (tx.feeBearer === 'self') {
    return '本地址支付';
  }
  if (tx.feeBearer === 'counterparty') {
    return '发送方支付';
  }
  return '—';
}

export function ethConfirmationText(confirmations: number): string {
  return `${confirmations.toLocaleString('zh-CN')} 次确认`;
}
