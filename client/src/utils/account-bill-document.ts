import type {
  AccountAddressBill,
  AccountMonthlySummary,
  AccountTxItem,
} from '@shared/api.interface';

import {
  formatBlockTime,
  formatGeneratedAt,
  formatMonthLabel,
} from './btc';
import {
  formatAtomic,
  formatAtomicPlain,
  formatSignedAtomic,
  formatSignedAtomicPlain,
} from './account';
import {
  accountConfirmationText,
  accountDirectionText,
  accountFeeDetailText,
  accountFeeOwnerText,
  accountStatusText,
  accountTxAmountLabel,
  describeAccountTx,
  getAccountTotals,
} from './account-summary';

function directionText(tx: AccountTxItem): string {
  if (tx.isContractTransfer && tx.direction === null) {
    return '合约/代币';
  }
  return accountDirectionText(tx);
}

function monthText(
  month: AccountMonthlySummary,
  bill: AccountAddressBill,
): string {
  const failed =
    month.failedCount > 0 ? `｜另有失败 ${month.failedCount} 笔` : '';
  return `${month.txCount} 笔成功${failed}｜收入 ${formatAtomic(
    month.incomeAtomic,
    bill.decimals,
  )} ${bill.symbol}｜支出 ${formatAtomic(
    month.expenseAtomic,
    bill.decimals,
  )} ${bill.symbol}｜自转 ${formatAtomic(
    month.selfAtomic,
    bill.decimals,
  )} ${bill.symbol}（${month.selfCount} 笔，不计收支）｜${
    bill.feeLabel
  } ${formatAtomic(month.feeAtomic, bill.decimals)} ${
    bill.symbol
  }｜净额 ${formatSignedAtomic(month.netAtomic, bill.decimals)} ${
    bill.symbol
  }`;
}

function txAmountPlain(
  tx: AccountTxItem,
  bill: AccountAddressBill,
): string {
  if (tx.direction === null) {
    return '未纳入';
  }
  if (tx.isError && tx.direction === 'in') {
    return '0';
  }
  if (tx.direction === 'in') {
    return `+${formatAtomicPlain(tx.inflowAtomic, bill.decimals)}`;
  }
  if (tx.direction === 'out') {
    return `-${formatAtomicPlain(tx.outflowAtomic, bill.decimals)}`;
  }
  return formatSignedAtomicPlain(tx.netAtomic, bill.decimals);
}

export function buildAccountBillText(
  bill: AccountAddressBill,
): string {
  const totals = getAccountTotals(bill.confirmedTxs);
  const lines: string[] = [];

  lines.push(`${bill.symbol} 链上账单`);
  lines.push(`地址：${bill.address}`);
  lines.push(`生成时间：${formatGeneratedAt(bill.generatedAt)}（北京时间）`);
  lines.push(`数据源：${bill.dataSourceName}（余额全量，明细最近一批）`);
  lines.push(
    `本次数据：${bill.confirmedTxs.length} 笔，其中失败 ${bill.failedCount} 笔，合约/代币转账 ${bill.contractTransferCount} 笔`,
  );
  lines.push('');
  lines.push('一、每月收付（按北京时间归月）');
  if (bill.monthlySummaries.length === 0) {
    lines.push('暂无交易。');
  } else {
    for (const month of bill.monthlySummaries) {
      lines.push(`${formatMonthLabel(month.month)}｜${monthText(month, bill)}`);
    }
    lines.push(
      `合计｜${totals.successCount} 笔成功｜另有失败 ${
        totals.failedCount
      } 笔｜收入 ${formatAtomic(
        totals.incomeAtomic.toString(),
        bill.decimals,
      )} ${bill.symbol}｜支出 ${formatAtomic(
        totals.expenseAtomic.toString(),
        bill.decimals,
      )} ${bill.symbol}｜自转 ${formatAtomic(
        totals.selfAtomic.toString(),
        bill.decimals,
      )} ${bill.symbol}（${totals.selfCount} 笔，不计收支）｜${
        bill.feeLabel
      } ${formatAtomic(totals.feeAtomic.toString(), bill.decimals)} ${
        bill.symbol
      }｜净额 ${formatSignedAtomic(
        totals.netAtomic.toString(),
        bill.decimals,
      )} ${bill.symbol}`,
    );
  }
  lines.push('');

  lines.push('二、逐笔明细');
  if (bill.confirmedTxs.length === 0) {
    lines.push(`暂无 ${bill.symbol} 主币交易。`);
  } else {
    bill.confirmedTxs.forEach((tx: AccountTxItem, index: number) => {
      lines.push(
        `${index + 1}. ${formatBlockTime(tx.blockTime)}｜${directionText(
          tx,
        )}｜${txAmountPlain(tx, bill)} ${bill.symbol}`,
      );
      lines.push(`   状态：${accountStatusText(tx)}（${tx.statusText}）`);
      lines.push(
        `   到账情况：${accountConfirmationText(tx.confirmations)}（${
          bill.tipLabel
        } ${tx.blockHeight}）`,
      );
      lines.push(
        `   ${bill.feeLabel}：${formatAtomicPlain(
          tx.feeAtomic,
          bill.decimals,
        )} ${bill.symbol}（${accountFeeOwnerText(tx, bill.feeLabel)}）`,
      );
      const feeDetail = accountFeeDetailText(tx, bill);
      if (feeDetail) {
        lines.push(`   费用拆项：${feeDetail}`);
      }
      lines.push(`   金额口径：${accountTxAmountLabel(tx, bill.feeLabel)}`);
      lines.push(`   发送方：${tx.from ?? '接口不提供'}`);
      lines.push(`   接收方：${tx.to ?? '接口不提供'}`);
      if (tx.contractAddress) {
        lines.push(`   合约/程序地址：${tx.contractAddress}`);
      }
      if (tx.failureReason) {
        lines.push(`   失败原因：${tx.failureReason}`);
      }
      lines.push(`   白话：${describeAccountTx(tx, bill)}`);
      lines.push(`   交易哈希：${tx.hash}`);
      if (bill.explorerTxUrlTemplate) {
        lines.push(
          `   区块浏览器：${bill.explorerTxUrlTemplate.replace(
            '{hash}',
            tx.hash,
          )}`,
        );
      }
    });
  }
  lines.push('');
  lines.push('以上为链上记录的客观整理，不做身份定性，也不构成投资建议。');
  return lines.join('\n');
}

const CSV_HEADER = [
  '记录类型',
  '月份或日期',
  '方向',
  '实际到账或扣款',
  '收入合计',
  '支出合计',
  '自转',
  '费用合计',
  '净额',
  '状态',
  '确认情况',
  '发送方',
  '接收方',
  '交易哈希',
  '说明',
];

const EMPTY_ROW = Array.from({ length: CSV_HEADER.length }).map(() => '');

function monthlyCsvRow(
  month: AccountMonthlySummary,
  bill: AccountAddressBill,
): string[] {
  const row: string[] = [...EMPTY_ROW];
  row[0] = '月度汇总';
  row[1] = formatMonthLabel(month.month);
  row[4] = formatAtomicPlain(month.incomeAtomic, bill.decimals);
  row[5] = formatAtomicPlain(month.expenseAtomic, bill.decimals);
  row[6] = formatAtomicPlain(month.selfAtomic, bill.decimals);
  row[7] = formatAtomicPlain(month.feeAtomic, bill.decimals);
  row[8] = formatSignedAtomicPlain(month.netAtomic, bill.decimals);
  row[9] = `${month.txCount} 笔成功，失败 ${month.failedCount} 笔`;
  row[14] = `自转 ${month.selfCount} 笔，不计收支`;
  return row;
}

function totalsCsvRow(bill: AccountAddressBill): string[] {
  const totals = getAccountTotals(bill.confirmedTxs);
  const row: string[] = [...EMPTY_ROW];
  row[0] = '合计';
  row[1] = '本次返回';
  row[4] = formatAtomicPlain(totals.incomeAtomic.toString(), bill.decimals);
  row[5] = formatAtomicPlain(totals.expenseAtomic.toString(), bill.decimals);
  row[6] = formatAtomicPlain(totals.selfAtomic.toString(), bill.decimals);
  row[7] = formatAtomicPlain(totals.feeAtomic.toString(), bill.decimals);
  row[8] = formatSignedAtomicPlain(
    totals.netAtomic.toString(),
    bill.decimals,
  );
  row[9] = `${totals.successCount} 笔成功，失败 ${totals.failedCount} 笔`;
  row[14] = `自转 ${totals.selfCount} 笔，不计收支`;
  return row;
}

function txCsvRow(
  tx: AccountTxItem,
  bill: AccountAddressBill,
): string[] {
  const row: string[] = [...EMPTY_ROW];
  row[0] = '明细';
  row[1] = formatBlockTime(tx.blockTime);
  row[2] = directionText(tx);
  row[3] = txAmountPlain(tx, bill);
  row[6] =
    tx.direction === 'self' && !tx.isError
      ? formatAtomicPlain(tx.valueAtomic, bill.decimals)
      : '';
  row[7] = formatAtomicPlain(tx.feeAtomic, bill.decimals);
  row[8] = formatSignedAtomicPlain(tx.netAtomic, bill.decimals);
  row[9] = `${accountStatusText(tx)}（${tx.statusText}）`;
  row[10] = `${accountConfirmationText(tx.confirmations)}；${bill.tipLabel} ${tx.blockHeight}`;
  row[11] = tx.from ?? '';
  row[12] = tx.to ?? '';
  row[13] = tx.hash;
  row[14] = [
    accountTxAmountLabel(tx, bill.feeLabel),
    accountFeeDetailText(tx, bill),
    tx.failureReason,
    describeAccountTx(tx, bill),
  ]
    .filter((value: string | null): value is string => Boolean(value))
    .join('；');
  return row;
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export function buildAccountBillCsv(bill: AccountAddressBill): string {
  const rows: string[][] = [CSV_HEADER];
  if (bill.monthlySummaries.length === 0) {
    const empty: string[] = [...EMPTY_ROW];
    empty[0] = '月度汇总';
    empty[1] = '暂无交易';
    rows.push(empty);
  } else {
    bill.monthlySummaries.forEach((month: AccountMonthlySummary) => {
      rows.push(monthlyCsvRow(month, bill));
    });
    rows.push(totalsCsvRow(bill));
  }
  bill.confirmedTxs.forEach((tx: AccountTxItem) => {
    rows.push(txCsvRow(tx, bill));
  });

  rows.push([
    '账单信息',
    '地址',
    bill.address,
    `${bill.symbol} 主币账单`,
    `生成时间 ${formatGeneratedAt(bill.generatedAt)}（北京时间）`,
    `数据源 ${bill.dataSourceName}`,
    `本次 ${bill.confirmedTxs.length} 笔，失败 ${bill.failedCount} 笔，合约/代币 ${bill.contractTransferCount} 笔`,
    ...Array.from({ length: CSV_HEADER.length - 7 }).map(() => ''),
  ]);
  rows.push([
    '账单信息',
    '说明',
    ...bill.scopeNotes,
    ...Array.from({
      length: CSV_HEADER.length - 2 - bill.scopeNotes.length,
    }).map(() => ''),
  ]);

  return rows
    .map((row: string[]) => row.map((value: string) => csvCell(value)).join(','))
    .join('\n');
}

export function downloadAccountBillCsv(bill: AccountAddressBill): void {
  const csv = buildAccountBillCsv(bill);
  const blob = new Blob([`\uFEFF${csv}`], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${bill.symbol}-bill-${bill.address.slice(0, 8)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
