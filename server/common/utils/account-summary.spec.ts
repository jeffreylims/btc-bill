import assert from 'node:assert/strict';
import test from 'node:test';

import {
  formatShanghaiMonth,
  summarizeAccountMonths,
} from './account-summary.ts';
import type {
  AccountTxItem,
  BtcDirection,
  BtcFeeBearer,
} from '@shared/api.interface.ts';

const dec15 = Math.floor(Date.parse('2026-12-15T12:00:00+08:00') / 1000);
const nov15 = Math.floor(Date.parse('2026-11-15T12:00:00+08:00') / 1000);

function tx(overrides: Partial<AccountTxItem> = {}): AccountTxItem {
  return {
    hash: '0x' + 'a'.repeat(64),
    direction: 'in',
    valueAtomic: '1000',
    inflowAtomic: '1000',
    outflowAtomic: '0',
    netAtomic: '1000',
    feeAtomic: '0',
    feeBearer: 'counterparty',
    feeParts: null,
    isError: false,
    isContractTransfer: false,
    contractNote: null,
    statusText: 'SUCCESS',
    failureReason: null,
    confirmations: 10,
    from: null,
    to: null,
    contractAddress: null,
    blockTime: dec15,
    blockHeight: 800_000,
    rawType: null,
    ...overrides,
  };
}

test('formatShanghaiMonth 按上海时区归月', () => {
  // 2026-12-15 04:00 UTC，上海为 12:00，仍属 12 月
  assert.equal(formatShanghaiMonth(dec15), '2026-12');
  assert.equal(formatShanghaiMonth(nov15), '2026-11');
});

test('跨月分组，结果按月份倒序', () => {
  const rows = summarizeAccountMonths([
    tx({ blockTime: nov15 }),
    tx({ blockTime: dec15, inflowAtomic: '2000' }),
  ]);
  assert.deepEqual(
    rows.map((r) => r.month),
    ['2026-12', '2026-11'],
  );
});

test('失败交易计入失败笔数，不计收入；转出本金与自付费用仍计入扣款', () => {
  const rows = summarizeAccountMonths([
    tx({
      direction: 'out',
      outflowAtomic: '1000',
      netAtomic: '-1050',
      feeAtomic: '50',
      feeBearer: 'self' as BtcFeeBearer,
      isError: true,
    }),
  ]);
  const row = rows[0];
  assert.equal(row.txCount, 0);
  assert.equal(row.failedCount, 1);
  assert.equal(row.incomeAtomic, '0');
  // outflowAtomic 已是实际扣款（含费用），本金照扣；费用单独记一笔
  assert.equal(row.expenseAtomic, '1000');
  assert.equal(row.feeAtomic, '50');
  assert.equal(row.netAtomic, '-1050');
});

test('自转本金计入自转笔数与本金，不计收入 / 支出；费用单独记录', () => {
  const rows = summarizeAccountMonths([
    tx({
      direction: 'self' as BtcDirection,
      valueAtomic: '3000',
      netAtomic: '-20',
      feeAtomic: '20',
      feeBearer: 'self' as BtcFeeBearer,
    }),
  ]);
  const row = rows[0];
  assert.equal(row.selfCount, 1);
  assert.equal(row.selfAtomic, '3000');
  assert.equal(row.incomeAtomic, '0');
  // 自转本金不计 expense；费用只进 feeAtomic，不重复进支出
  assert.equal(row.expenseAtomic, '0');
  assert.equal(row.feeAtomic, '20');
});

test('正常收入与支出分别累加', () => {
  const rows = summarizeAccountMonths([
    tx({ inflowAtomic: '1000' }),
    tx({
      direction: 'out',
      outflowAtomic: '800',
      netAtomic: '-820',
      feeAtomic: '20',
      feeBearer: 'self' as BtcFeeBearer,
    }),
  ]);
  const row = rows[0];
  assert.equal(row.txCount, 2);
  assert.equal(row.failedCount, 0);
  assert.equal(row.incomeAtomic, '1000');
  // outflowAtomic 已含自付费用，支出不重复加费用
  assert.equal(row.expenseAtomic, '800');
  assert.equal(row.feeAtomic, '20');
  assert.equal(row.netAtomic, '180');
});
