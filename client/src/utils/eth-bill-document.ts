import type {
  BtcDirection,
  EthAddressBill,
  EthMonthlySummary,
  EthTxItem,
} from '@shared/api.interface';

import {
  formatBlockTime,
  formatGeneratedAt,
  formatMonthLabel,
  shortenMiddle,
} from './btc';
import {
  formatEth,
  formatEthPlain,
  formatGwei,
  formatSignedEth,
  formatSignedEthPlain,
} from './eth';
import {
  describeEthTx,
  ethConfirmationText,
  ethFeeOwnerText,
  ethTxAmountLabel,
  getEthTotals,
} from './eth-summary';

const ETH_SCOPE_NOTE =
  '数据来自 Routescan 公开接口（免 key），余额是地址当前全量 ETH 主币余额；交易明细通常最多返回最近 50 笔普通交易，不是完整历史。不含 ERC-20 / NFT 代币转账、合约内部转账和代币余额，不做身份定性。';

const DIRECTION_LABELS: Record<BtcDirection, string> = {
  in: '收入',
  out: '支出',
  self: '自转',
};

function directionText(tx: EthTxItem): string {
  if (tx.isError) {
    return `${DIRECTION_LABELS[tx.direction]}（失败）`;
  }
  if (tx.isSpecialInflow) {
    return '特殊转入';
  }
  return DIRECTION_LABELS[tx.direction];
}

function monthText(month: EthMonthlySummary): string {
  const failed =
    month.failedCount > 0 ? `｜另有失败 ${month.failedCount} 笔` : '';
  return `${month.txCount} 笔成功${failed}｜收入 ${formatEth(
    month.incomeWei,
  )} ETH｜特殊转入 ${formatEth(
    month.specialInflowWei,
  )} ETH（${month.specialInflowCount} 笔）｜支出 ${formatEth(
    month.expenseWei,
  )} ETH｜自转 ${formatEth(month.selfWei)} ETH（${
    month.selfCount
  } 笔，不计收支）｜gas 合计 ${formatEth(
    month.gasFeeWei,
  )} ETH｜净额 ${formatSignedEth(month.netWei)} ETH`;
}

function formatTxAmountPlain(tx: EthTxItem): string {
  if (tx.direction === 'in') {
    return `+${formatEthPlain(tx.inflowWei)}`;
  }
  if (tx.direction === 'out') {
    return `-${formatEthPlain(tx.outflowWei)}`;
  }
  return formatSignedEthPlain(tx.netWei);
}

export function buildEthBillText(bill: EthAddressBill): string {
  const totals = getEthTotals(bill.confirmedTxs);
  const lines: string[] = [];

  lines.push('ETH 链上账单');
  lines.push(`地址：${bill.address}`);
  lines.push(`生成时间：${formatGeneratedAt(bill.generatedAt)}（北京时间）`);
  lines.push(`数据源：${bill.dataSourceName}（余额全量，明细最近一批）`);
  lines.push(
    `本次数据：${bill.confirmedTxs.length} 笔普通交易，其中失败 ${bill.failedCount} 笔`,
  );
  lines.push(`说明：${ETH_SCOPE_NOTE}`);
  lines.push('');

  lines.push('一、每月收付（按北京时间归月）');
  if (bill.monthlySummaries.length === 0) {
    lines.push('暂无交易。');
  } else {
    for (const month of bill.monthlySummaries) {
      lines.push(`${formatMonthLabel(month.month)}｜${monthText(month)}`);
    }
    lines.push(
      `合计｜${totals.successCount} 笔成功｜另有失败 ${
        totals.failedCount
      } 笔｜收入 ${formatEth(
        totals.incomeWei.toString(),
      )} ETH｜特殊转入 ${formatEth(
        totals.specialInflowWei.toString(),
      )} ETH（${totals.specialInflowCount} 笔）｜支出 ${formatEth(
        totals.expenseWei.toString(),
      )} ETH｜自转 ${formatEth(
        totals.selfWei.toString(),
      )} ETH（${totals.selfCount} 笔，不计收支）｜gas 合计 ${formatEth(
        totals.gasFeeWei.toString(),
      )} ETH｜净额 ${formatSignedEth(totals.netWei.toString())} ETH`,
    );
  }
  lines.push('');

  lines.push('二、逐笔明细');
  if (bill.confirmedTxs.length === 0) {
    lines.push('暂无普通 ETH 交易。');
  } else {
    bill.confirmedTxs.forEach((tx: EthTxItem, index: number) => {
      lines.push(
        `${index + 1}. ${formatBlockTime(tx.blockTime)}｜${directionText(
          tx,
        )}｜${formatTxAmountPlain(tx)} ETH`,
      );
      lines.push(`   状态：${tx.isError ? '交易失败' : '交易成功'}`);
      lines.push(
        `   到账情况：${ethConfirmationText(tx.confirmations)}（区块 ${tx.blockHeight}）`,
      );
      lines.push(
        `   gas 费：${formatEthPlain(tx.gasFeeWei)} ETH（${ethFeeOwnerText(
          tx,
        )}，${formatGwei(tx.gasPriceWei)} Gwei × ${tx.gasUsed}）`,
      );
      lines.push(`   金额口径：${ethTxAmountLabel(tx)}`);
      lines.push(`   发送方：${tx.from}`);
      lines.push(`   接收方：${tx.to ?? '合约创建（无普通接收地址）'}`);
      lines.push(`   白话：${describeEthTx(tx)}`);
      lines.push(`   交易哈希：${tx.hash}`);
      lines.push(`   区块浏览器：https://etherscan.io/tx/${tx.hash}`);
    });
  }
  lines.push('');
  lines.push('以上为链上记录的客观整理，不做身份定性，也不构成投资建议。');

  return lines.join('\n');
}

const CSV_HEADER = [
  '记录类型',
  '日期或月份',
  '方向',
  '金额(ETH)',
  '到账合计(ETH)',
  '扣款合计(ETH)',
  '净额(ETH)',
  'gas费(ETH)',
  'gas承担',
  '确认情况',
  '交易状态',
  '发送方',
  '接收方',
  '交易哈希',
  '备注',
  '白话总结',
  '特殊转入(ETH)',
  '自转(ETH)',
];

const EMPTY_ROW = Array.from({ length: CSV_HEADER.length }).map(() => '');

function monthlyCsvRow(
  type: string,
  label: string,
  month: EthMonthlySummary,
): (string | number)[] {
  const row: (string | number)[] = [...EMPTY_ROW];
  row[0] = type;
  row[1] = label;
  row[4] = formatEthPlain(month.incomeWei);
  row[5] = formatEthPlain(month.expenseWei);
  row[6] = formatSignedEthPlain(month.netWei);
  row[7] = formatEthPlain(month.gasFeeWei);
  row[14] = `${month.txCount} 笔成功，失败 ${
    month.failedCount
  } 笔；自转 ${month.selfCount} 笔；特殊转入 ${
    month.specialInflowCount
  } 笔`;
  row[16] = formatEthPlain(month.specialInflowWei);
  row[17] = formatEthPlain(month.selfWei);
  return row;
}

function txCsvRow(tx: EthTxItem): (string | number)[] {
  const row: (string | number)[] = [...EMPTY_ROW];
  row[0] = '明细';
  row[1] = formatBlockTime(tx.blockTime);
  row[2] = directionText(tx);
  row[3] = formatTxAmountPlain(tx);
  row[7] = formatEthPlain(tx.gasFeeWei);
  row[8] = ethFeeOwnerText(tx);
  row[9] = ethConfirmationText(tx.confirmations);
  row[10] = tx.isError ? '交易失败' : '交易成功';
  row[11] = tx.from;
  row[12] = tx.to ?? '';
  row[13] = tx.hash;
  row[14] = `${ethTxAmountLabel(tx)}；区块 ${tx.blockHeight}；${formatGwei(
    tx.gasPriceWei,
  )} Gwei × ${tx.gasUsed}`;
  row[15] = describeEthTx(tx);
  row[16] = tx.isSpecialInflow ? formatEthPlain(tx.inflowWei) : '';
  row[17] =
    tx.direction === 'self' && !tx.isError
      ? formatEthPlain(tx.valueWei)
      : '';
  return row;
}

export function buildEthBillCsv(bill: EthAddressBill): string {
  const totals = getEthTotals(bill.confirmedTxs);
  const rows: (string | number)[][] = [];

  rows.push(CSV_HEADER);

  if (bill.monthlySummaries.length === 0) {
    const row: (string | number)[] = [...EMPTY_ROW];
    row[0] = '月度汇总';
    row[1] = '暂无交易';
    rows.push(row);
  } else {
    bill.monthlySummaries.forEach((month: EthMonthlySummary) => {
      rows.push(monthlyCsvRow('月度汇总', formatMonthLabel(month.month), month));
    });
    const totalsMonth: EthMonthlySummary = {
      month: '',
      txCount: totals.successCount,
      failedCount: totals.failedCount,
      incomeWei: totals.incomeWei.toString(),
      specialInflowWei: totals.specialInflowWei.toString(),
      specialInflowCount: totals.specialInflowCount,
      expenseWei: totals.expenseWei.toString(),
      selfCount: totals.selfCount,
      selfWei: totals.selfWei.toString(),
      gasFeeWei: totals.gasFeeWei.toString(),
      netWei: totals.netWei.toString(),
    };
    rows.push(monthlyCsvRow('合计', '全部月份', totalsMonth));
  }

  if (bill.confirmedTxs.length === 0) {
    const row: (string | number)[] = [...EMPTY_ROW];
    row[0] = '明细';
    row[1] = '暂无交易';
    rows.push(row);
  } else {
    bill.confirmedTxs.forEach((tx: EthTxItem) => {
      rows.push(txCsvRow(tx));
    });
  }

  const infoRow: (string | number)[] = [...EMPTY_ROW];
  infoRow[0] = '账单信息';
  infoRow[1] = `地址：${bill.address}`;
  infoRow[2] = `生成时间：${formatGeneratedAt(bill.generatedAt)}（北京时间）`;
  infoRow[14] = `${bill.dataSourceName} · 余额 ${formatEth(
    bill.balanceWei,
  )} ETH · ${bill.confirmedTxs.length} 笔普通交易，失败 ${bill.failedCount} 笔`;
  infoRow[15] = ETH_SCOPE_NOTE;
  rows.push(infoRow);

  return rows
    .map((row: (string | number)[]) =>
      row
        .map((cell: string | number) => {
          const text = String(cell);
          return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        })
        .join(','),
    )
    .join('\n');
}

export function buildEthBillFilename(bill: EthAddressBill): string {
  const shortAddress = shortenMiddle(bill.address, 8, 6).replace('…', '-');
  const date = formatGeneratedAt(bill.generatedAt)
    .slice(0, 10)
    .replace(/-/g, '');
  return `eth-bill-${shortAddress}-${date}.csv`;
}

export function downloadEthBillCsv(bill: EthAddressBill): void {
  const csv = buildEthBillCsv(bill);
  const blob = new Blob([`\uFEFF${csv}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = buildEthBillFilename(bill);
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
