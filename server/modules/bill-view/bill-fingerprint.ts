import { createHash } from 'crypto';

import type {
  AccountAddressBill,
  AccountTxItem,
  BtcAddressBill,
  BtcTxItem,
  EthAddressBill,
  EthTxItem,
} from '@shared/api.interface';

/**
 * 账单指纹：只取链上事实字段，按固定字段顺序与稳定键序规范化后算 SHA-256。
 * 生成时间、法币估值、来源名称与 URL、缓存/新鲜度标记、限制说明等外围或易变字段
 * 一律不纳入，保证同一份数据反复取数指纹不变、任何事实字段变化指纹立即不同。
 * 金额一律用最小单位整数（BTC 的 sat、其他链的定点字符串），不用展示字符串。
 */

type FingerprintScalar = string | number | boolean | null;
type FingerprintRecord = Record<string, FingerprintScalar>;

interface FingerprintFacts {
  format: 'bill-fingerprint';
  version: 1;
  chain: string;
  address: string;
  balanceAtomic: string;
  totals: FingerprintRecord;
  monthly: FingerprintRecord[];
  txs: FingerprintRecord[];
}

export interface BtcFingerprintTotals {
  confirmedCount: number;
  coinbaseCount: number;
  coinbaseSat: number;
  incomeSat: number;
  expenseSat: number;
}

export interface EthFingerprintTotals {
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

export interface AccountFingerprintTotals {
  successCount: number;
  failedCount: number;
  incomeAtomic: bigint;
  incomeCount: number;
  expenseAtomic: bigint;
  expenseCount: number;
  selfCount: number;
  selfAtomic: bigint;
  feeAtomic: bigint;
  netAtomic: bigint;
}

const intText = (value: number): string => String(Math.trunc(value));

const bigText = (value: string): string => BigInt(value).toString();

const bigSumText = (value: bigint): string => value.toString();

const compareKey = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;

/** 键名排序稳定：对象键按字典序输出，数组保持传入顺序 */
const stableStringify = (value: unknown): string => {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value) ?? 'null';
  }
  if (Array.isArray(value)) {
    return `[${value.map((item: unknown) => stableStringify(item)).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((key: string) => record[key] !== undefined)
    .sort(compareKey);
  const members = keys.map(
    (key: string) => `${JSON.stringify(key)}:${stableStringify(record[key])}`,
  );
  return `{${members.join(',')}}`;
};

const sortRecords = (
  rows: FingerprintRecord[],
  key: string,
): FingerprintRecord[] =>
  [...rows].sort((a: FingerprintRecord, b: FingerprintRecord) =>
    compareKey(String(a[key] ?? ''), String(b[key] ?? '')),
  );

const hashFacts = (facts: FingerprintFacts): string =>
  createHash('sha256').update(stableStringify(facts), 'utf8').digest('hex');

const btcTxFacts = (tx: BtcTxItem): FingerprintRecord => ({
  hash: tx.txid,
  direction: tx.direction,
  inflowSat: intText(tx.inflowSat),
  outflowSat: intText(tx.outflowSat),
  changeSat: intText(tx.changeSat),
  netSat: intText(tx.netSat),
  feeSat: intText(tx.feeSat),
  feeBearer: tx.feeBearer,
  isCoinbase: tx.isCoinbase,
  blockHeight: tx.blockHeight === null ? null : intText(tx.blockHeight),
  blockTime: tx.blockTime === null ? null : intText(tx.blockTime),
});

const ethTxFacts = (tx: EthTxItem): FingerprintRecord => ({
  hash: tx.hash,
  direction: tx.direction,
  valueWei: bigText(tx.valueWei),
  inflowWei: bigText(tx.inflowWei),
  outflowWei: bigText(tx.outflowWei),
  netWei: bigText(tx.netWei),
  gasFeeWei: bigText(tx.gasFeeWei),
  feeBearer: tx.feeBearer,
  isSpecialInflow: tx.isSpecialInflow,
  isError: tx.isError,
  blockHeight: intText(tx.blockHeight),
  blockTime: intText(tx.blockTime),
});

const accountTxFacts = (tx: AccountTxItem): FingerprintRecord => ({
  hash: tx.hash,
  direction: tx.direction,
  valueAtomic: bigText(tx.valueAtomic),
  inflowAtomic: bigText(tx.inflowAtomic),
  outflowAtomic: bigText(tx.outflowAtomic),
  netAtomic: bigText(tx.netAtomic),
  feeAtomic: bigText(tx.feeAtomic),
  feeBearer: tx.feeBearer,
  isError: tx.isError,
  isContractTransfer: tx.isContractTransfer,
  blockHeight: intText(tx.blockHeight),
  blockTime: intText(tx.blockTime),
});

export const computeBtcBillFingerprint = (
  bill: BtcAddressBill,
  totals: BtcFingerprintTotals,
): string =>
  hashFacts({
    format: 'bill-fingerprint',
    version: 1,
    chain: 'btc',
    address: bill.address,
    balanceAtomic: intText(bill.balanceSat),
    totals: {
      confirmedCount: totals.confirmedCount,
      coinbaseCount: totals.coinbaseCount,
      coinbaseSat: intText(totals.coinbaseSat),
      incomeSat: intText(totals.incomeSat),
      expenseSat: intText(totals.expenseSat),
    },
    monthly: sortRecords(
      bill.monthlySummaries.map((row) => ({
        month: row.month,
        txCount: intText(row.txCount),
        coinbaseCount: intText(row.coinbaseCount),
        incomeSat: intText(row.incomeSat),
        coinbaseSat: intText(row.coinbaseSat),
        expenseSat: intText(row.expenseSat),
        netSat: intText(row.netSat),
      })),
      'month',
    ),
    txs: sortRecords(bill.confirmedTxs.map(btcTxFacts), 'hash'),
  });

export const computeEthBillFingerprint = (
  bill: EthAddressBill,
  totals: EthFingerprintTotals,
): string =>
  hashFacts({
    format: 'bill-fingerprint',
    version: 1,
    chain: bill.chain,
    address: bill.address,
    balanceAtomic: bigText(bill.balanceWei),
    totals: {
      successCount: totals.successCount,
      failedCount: totals.failedCount,
      incomeWei: bigSumText(totals.incomeWei),
      specialInflowWei: bigSumText(totals.specialInflowWei),
      specialInflowCount: totals.specialInflowCount,
      expenseWei: bigSumText(totals.expenseWei),
      selfCount: totals.selfCount,
      selfWei: bigSumText(totals.selfWei),
      gasFeeWei: bigSumText(totals.gasFeeWei),
      netWei: bigSumText(totals.netWei),
    },
    monthly: sortRecords(
      bill.monthlySummaries.map((row) => ({
        month: row.month,
        txCount: intText(row.txCount),
        failedCount: intText(row.failedCount),
        incomeWei: bigText(row.incomeWei),
        specialInflowWei: bigText(row.specialInflowWei),
        specialInflowCount: intText(row.specialInflowCount),
        expenseWei: bigText(row.expenseWei),
        selfCount: intText(row.selfCount),
        selfWei: bigText(row.selfWei),
        gasFeeWei: bigText(row.gasFeeWei),
        netWei: bigText(row.netWei),
      })),
      'month',
    ),
    txs: sortRecords(bill.confirmedTxs.map(ethTxFacts), 'hash'),
  });

export const computeAccountBillFingerprint = (
  bill: AccountAddressBill,
  totals: AccountFingerprintTotals,
): string =>
  hashFacts({
    format: 'bill-fingerprint',
    version: 1,
    chain: bill.chain,
    address: bill.address,
    balanceAtomic: bigText(bill.balanceAtomic),
    totals: {
      successCount: totals.successCount,
      failedCount: totals.failedCount,
      incomeAtomic: bigSumText(totals.incomeAtomic),
      incomeCount: totals.incomeCount,
      expenseAtomic: bigSumText(totals.expenseAtomic),
      expenseCount: totals.expenseCount,
      selfCount: totals.selfCount,
      selfAtomic: bigSumText(totals.selfAtomic),
      feeAtomic: bigSumText(totals.feeAtomic),
      netAtomic: bigSumText(totals.netAtomic),
    },
    monthly: sortRecords(
      bill.monthlySummaries.map((row) => ({
        month: row.month,
        txCount: intText(row.txCount),
        failedCount: intText(row.failedCount),
        incomeAtomic: bigText(row.incomeAtomic),
        expenseAtomic: bigText(row.expenseAtomic),
        selfCount: intText(row.selfCount),
        selfAtomic: bigText(row.selfAtomic),
        feeAtomic: bigText(row.feeAtomic),
        netAtomic: bigText(row.netAtomic),
      })),
      'month',
    ),
    txs: sortRecords(bill.confirmedTxs.map(accountTxFacts), 'hash'),
  });
