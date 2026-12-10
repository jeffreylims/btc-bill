import type {
  BtcAddressBill,
  BtcMonthlySummary,
  BtcTxItem,
} from '@shared/api.interface';
import { BTC_ADDRESS_TYPE_LABELS } from '@shared/api.interface';

import {
  formatBlockTime,
  formatBtc,
  formatBtcPlain,
  formatGeneratedAt,
  formatMonthLabel,
  formatSignedBtc,
  formatSignedBtcPlain,
} from './btc';
import {
  confirmationText,
  describeInputTypes,
  describeTx,
  feeOwnerText,
  formatTxAmount,
  txDirectionLabel,
} from './tx-summary';

export const BILL_SCOPE_NOTE =
  '公开接口只返回最近一批记录（通常最多 50 笔已确认、50 笔待打包），不是完整历史；也不提供交易被替换、丢弃或冲突的状态，本工具不会猜测。只统计 BTC 主链转账，不含铭文、BRC-20、Runes 等代币，不做身份定性。';

export interface ConfirmedTotals {
  count: number;
  coinbaseCount: number;
  incomeSat: number;
  coinbaseSat: number;
  expenseSat: number;
  netSat: number;
}

export function getConfirmedTotals(txs: BtcTxItem[]): ConfirmedTotals {
  let incomeSat = 0;
  let coinbaseSat = 0;
  let coinbaseCount = 0;
  let expenseSat = 0;

  for (const tx of txs) {
    if (tx.isCoinbase) {
      coinbaseCount += 1;
      coinbaseSat += tx.inflowSat;
    } else {
      incomeSat += tx.inflowSat;
    }
    expenseSat += tx.outflowSat;
  }

  return {
    count: txs.length,
    coinbaseCount,
    incomeSat,
    coinbaseSat,
    expenseSat,
    netSat: incomeSat + coinbaseSat - expenseSat,
  };
}

export function getTxAmountText(tx: BtcTxItem): string {
  return `${formatTxAmount(tx)} BTC`;
}

function formatTxAmountPlain(tx: BtcTxItem): string {
  if (tx.direction === 'in') {
    return `+${formatBtcPlain(tx.inflowSat)}`;
  }
  if (tx.direction === 'out') {
    return `-${formatBtcPlain(tx.outflowSat)}`;
  }
  return formatSignedBtcPlain(tx.netSat);
}

function detailNote(tx: BtcTxItem): string {
  const notes: string[] = [];
  if (tx.isCoinbase) {
    notes.push('区块出块奖励，由系统新发行，不是他人转账');
  }
  if (tx.rbfSignaled) {
    notes.push('带 RBF 标记，确认前可能被更高手续费交易替换');
  }
  if (tx.direction === 'self') {
    notes.push(`找零 ${formatBtcPlain(tx.changeSat)} BTC 转回本地址`);
  }
  return notes.join('；');
}

function monthMoneyText(month: BtcMonthlySummary): string {
  const reward =
    month.coinbaseSat > 0
      ? `｜系统奖励 ${formatBtc(month.coinbaseSat)} BTC（${month.coinbaseCount} 笔）`
      : '';
  return `${month.txCount} 笔｜到账（转账） ${formatBtc(
    month.incomeSat,
  )} BTC${reward}｜实际扣款 ${formatBtc(
    month.expenseSat,
  )} BTC｜净额 ${formatSignedBtc(month.netSat)} BTC`;
}

export function buildBillText(bill: BtcAddressBill): string {
  const totals = getConfirmedTotals(bill.confirmedTxs);
  const lines: string[] = [];

  lines.push('BTC 链上账单');
  lines.push(`地址：${bill.address}`);
  lines.push(`地址类型：${BTC_ADDRESS_TYPE_LABELS[bill.addressType]}`);
  lines.push(`生成时间：${formatGeneratedAt(bill.generatedAt)}（北京时间）`);
  lines.push(
    `本次数据：${bill.confirmedTxs.length} 笔已确认、${bill.pendingTxs.length} 笔待打包`,
  );
  lines.push(`说明：${BILL_SCOPE_NOTE}`);
  lines.push('');

  lines.push('一、每月收付（只算已确认）');
  if (bill.monthlySummaries.length === 0) {
    lines.push('暂无已确认交易。');
  } else {
    for (const month of bill.monthlySummaries) {
      lines.push(`${formatMonthLabel(month.month)}｜${monthMoneyText(month)}`);
    }
    const rewardText =
      totals.coinbaseSat > 0
        ? `｜系统奖励 ${formatBtc(totals.coinbaseSat)} BTC（${
            totals.coinbaseCount
          } 笔）`
        : '';
    lines.push(
      `合计｜${totals.count} 笔｜到账（转账） ${formatBtc(
        totals.incomeSat,
      )} BTC${rewardText}｜实际扣款 ${formatBtc(
        totals.expenseSat,
      )} BTC｜净额 ${formatSignedBtc(totals.netSat)} BTC`,
    );
  }
  lines.push('');

  lines.push('二、逐笔明细（已确认）');
  if (bill.confirmedTxs.length === 0) {
    lines.push('暂无已确认交易。');
  } else {
    bill.confirmedTxs.forEach((tx: BtcTxItem, index: number) => {
      lines.push(
        `${index + 1}. ${formatBlockTime(tx.blockTime)}｜${txDirectionLabel(
          tx,
        )}｜${getTxAmountText(tx)}`,
      );
      lines.push(`   到账情况：${confirmationText(tx.confirmations)}`);
      lines.push(
        `   手续费：${formatBtc(tx.feeSat)} BTC（${feeOwnerText(tx)}）`,
      );
      lines.push(`   资金来源：${describeInputTypes(tx.inputAddresses)}`);
      lines.push(`   白话：${describeTx(tx, false)}`);
      lines.push(`   交易哈希：${tx.txid}`);
    });
  }
  lines.push('');

  lines.push('三、还没确认的交易（没算进账单）');
  if (bill.pendingTxs.length === 0) {
    lines.push('没有待打包交易。');
  } else {
    bill.pendingTxs.forEach((tx: BtcTxItem, index: number) => {
      lines.push(
        `${index + 1}. 还没上链｜${txDirectionLabel(tx)}｜${getTxAmountText(
          tx,
        )}`,
      );
      lines.push(`   到账情况：${confirmationText(tx.confirmations)}`);
      lines.push(
        `   手续费：${formatBtc(tx.feeSat)} BTC（${feeOwnerText(tx)}）`,
      );
      lines.push(`   资金来源：${describeInputTypes(tx.inputAddresses)}`);
      lines.push(`   白话：${describeTx(tx, false)}`);
      lines.push(`   交易哈希：${tx.txid}`);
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
  '金额(BTC)',
  '到账合计(BTC)',
  '扣款合计(BTC)',
  '净额(BTC)',
  '手续费(BTC)',
  '手续费承担',
  '确认情况',
  '资金来源',
  '交易哈希',
  '备注',
  '白话总结',
];

const EMPTY_ROW = Array.from({ length: CSV_HEADER.length }).map(() => '');

function monthlyCsvRow(
  type: string,
  label: string,
  txCount: number,
  incomeSat: number,
  coinbaseCount: number,
  coinbaseSat: number,
  expenseSat: number,
  netSat: number,
): (string | number)[] {
  const row: (string | number)[] = [...EMPTY_ROW];
  row[0] = type;
  row[1] = label;
  row[4] = formatBtcPlain(incomeSat);
  row[5] = formatBtcPlain(expenseSat);
  row[6] = formatSignedBtcPlain(netSat);
  row[12] =
    `${txCount} 笔已确认` +
    (coinbaseSat > 0
      ? `，其中系统奖励 ${coinbaseCount} 笔 ${formatBtcPlain(
          coinbaseSat,
        )} BTC（不计入到账合计，计入净额）`
      : '');
  return row;
}

function txCsvRow(type: string, tx: BtcTxItem): (string | number)[] {
  const row: (string | number)[] = [...EMPTY_ROW];
  row[0] = type;
  row[1] = type === '待打包' ? '还没上链' : formatBlockTime(tx.blockTime);
  row[2] = txDirectionLabel(tx);
  row[3] = formatTxAmountPlain(tx);
  row[7] = formatBtcPlain(tx.feeSat);
  row[8] = feeOwnerText(tx);
  row[9] = confirmationText(tx.confirmations);
  row[10] = describeInputTypes(tx.inputAddresses);
  row[11] = tx.txid;
  row[12] = detailNote(tx);
  row[13] = describeTx(tx, false);
  return row;
}

export function buildBillCsv(bill: BtcAddressBill): string {
  const totals = getConfirmedTotals(bill.confirmedTxs);
  const rows: (string | number)[][] = [];

  rows.push(CSV_HEADER);

  if (bill.monthlySummaries.length === 0) {
    const row: (string | number)[] = [...EMPTY_ROW];
    row[0] = '月度汇总';
    row[1] = '暂无已确认交易';
    rows.push(row);
  } else {
    bill.monthlySummaries.forEach((month: BtcMonthlySummary) => {
      rows.push(
        monthlyCsvRow(
          '月度汇总',
          formatMonthLabel(month.month),
          month.txCount,
          month.incomeSat,
          month.coinbaseCount,
          month.coinbaseSat,
          month.expenseSat,
          month.netSat,
        ),
      );
    });
    rows.push(
      monthlyCsvRow(
        '合计',
        '全部月份',
        totals.count,
        totals.incomeSat,
        totals.coinbaseCount,
        totals.coinbaseSat,
        totals.expenseSat,
        totals.netSat,
      ),
    );
  }

  if (bill.confirmedTxs.length === 0) {
    const row: (string | number)[] = [...EMPTY_ROW];
    row[0] = '明细';
    row[1] = '暂无已确认交易';
    rows.push(row);
  } else {
    bill.confirmedTxs.forEach((tx: BtcTxItem) => {
      rows.push(txCsvRow('明细', tx));
    });
  }

  bill.pendingTxs.forEach((tx: BtcTxItem) => {
    rows.push(txCsvRow('待打包', tx));
  });

  const infoRow: (string | number)[] = [...EMPTY_ROW];
  infoRow[0] = '账单信息';
  infoRow[1] = `地址：${bill.address}`;
  infoRow[2] = `生成时间：${formatGeneratedAt(bill.generatedAt)}（北京时间）`;
  infoRow[12] =
    `${BTC_ADDRESS_TYPE_LABELS[bill.addressType]} · ${bill.confirmedTxs.length} 笔已确认、${bill.pendingTxs.length} 笔待打包` +
    (totals.coinbaseCount > 0
      ? `，其中系统奖励 ${totals.coinbaseCount} 笔`
      : '');
  infoRow[13] = BILL_SCOPE_NOTE;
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

export function buildBillFilename(bill: BtcAddressBill): string {
  const shortAddress =
    bill.address.length > 14
      ? `${bill.address.slice(0, 8)}-${bill.address.slice(-6)}`
      : bill.address;
  const date = formatGeneratedAt(bill.generatedAt).slice(0, 10).replace(/-/g, '');
  return `btc-bill-${shortAddress}-${date}.csv`;
}

export function downloadBillCsv(bill: BtcAddressBill): void {
  const csv = buildBillCsv(bill);
  const blob = new Blob([`\uFEFF${csv}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = buildBillFilename(bill);
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
