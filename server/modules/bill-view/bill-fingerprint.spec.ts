import assert from 'node:assert/strict';
import test from 'node:test';

import { computeBtcBillFingerprint } from './bill-fingerprint.ts';
import type { BtcFingerprintTotals } from './bill-fingerprint.ts';
import type {
  BtcAddressBill,
  BtcTxItem,
} from '../../../shared/api.interface.ts';

const TOTALS: BtcFingerprintTotals = {
  confirmedCount: 2,
  coinbaseCount: 0,
  coinbaseSat: 0,
  incomeSat: 300_000,
  expenseSat: 120_000,
};

const tx = (overrides: Partial<BtcTxItem> = {}): BtcTxItem => ({
  txid: 'a'.repeat(64),
  direction: 'in',
  inflowSat: 200_000,
  outflowSat: 0,
  changeSat: 0,
  netSat: 200_000,
  feeSat: 1_000,
  feeBearer: 'counterparty',
  isCoinbase: false,
  rbfSignaled: false,
  confirmed: true,
  confirmations: 6,
  inputAddresses: [],
  outputAddresses: [],
  blockTime: 1_800_000_000,
  blockHeight: 800_000,
  mempoolSeenAt: null,
  ...overrides,
});

const bill = (overrides: Partial<BtcAddressBill> = {}): BtcAddressBill => ({
  chain: 'btc',
  address: 'bc1qexampleaddress0000000000000000000000000',
  addressType: 'segwit',
  chainStats: { fundedSat: 500_000, spentSat: 120_000, txCount: 2, utxoCount: 3 },
  mempoolStats: { fundedSat: 0, spentSat: 0, txCount: 0, utxoCount: 0 },
  balanceSat: 380_000,
  fiatValuation: {
    usd: 100,
    cny: 720,
    usdPerBtc: 60_000,
    usdCnyRate: 7.2,
    pricedAt: '2026-12-11T00:00:00.000Z',
  },
  confirmedTxs: [
    tx(),
    tx({
      txid: 'b'.repeat(64),
      direction: 'out',
      inflowSat: 0,
      outflowSat: 120_000,
      netSat: -120_000,
      feeSat: 2_000,
      feeBearer: 'self',
    }),
  ],
  pendingTxs: [],
  monthlySummaries: [
    {
      month: '2026-12',
      txCount: 2,
      coinbaseCount: 0,
      incomeSat: 200_000,
      coinbaseSat: 0,
      expenseSat: 120_000,
      netSat: 80_000,
    },
  ],
  tipHeight: 800_010,
  generatedAt: '2026-12-11T08:00:00.000Z',
  source: 'mempool.space',
  truncated: false,
  dataSourceName: 'mempool.space',
  ...overrides,
});

test('同一份数据两次计算结果一致，且生成时间 / 行情 / 确认数不进入指纹', () => {
  const first = computeBtcBillFingerprint(bill(), TOTALS);
  const second = computeBtcBillFingerprint(bill(), TOTALS);
  assert.match(first, /^[0-9a-f]{64}$/u);
  assert.equal(first, second);

  const refreshed = computeBtcBillFingerprint(
    bill({
      generatedAt: '2026-12-11T09:30:00.000Z',
      tipHeight: 800_050,
      fiatValuation: null,
      dataSourceName: 'blockstream.info',
      source: 'blockstream.info',
      confirmedTxs: [
        tx({ confirmations: 40 }),
        tx({
          txid: 'b'.repeat(64),
          direction: 'out',
          inflowSat: 0,
          outflowSat: 120_000,
          netSat: -120_000,
          feeSat: 2_000,
          feeBearer: 'self',
          confirmations: 40,
        }),
      ],
    }),
    TOTALS,
  );
  assert.equal(refreshed, first);
});

test('地址改一个字符指纹立即不同', () => {
  const base = computeBtcBillFingerprint(bill(), TOTALS);
  const changed = computeBtcBillFingerprint(
    bill({ address: 'bc1qexampleaddress0000000000000000000000001' }),
    TOTALS,
  );
  assert.notEqual(changed, base);
});

test('金额改 1 聪指纹立即不同', () => {
  const base = computeBtcBillFingerprint(bill(), TOTALS);
  const txChanged = computeBtcBillFingerprint(
    bill({ confirmedTxs: [tx({ inflowSat: 200_001 }), ...bill().confirmedTxs.slice(1)] }),
    TOTALS,
  );
  assert.notEqual(txChanged, base);

  const balanceChanged = computeBtcBillFingerprint(
    bill({ balanceSat: 380_001 }),
    TOTALS,
  );
  assert.notEqual(balanceChanged, base);

  const monthlyChanged = computeBtcBillFingerprint(
    bill({
      monthlySummaries: [
        {
          month: '2026-12',
          txCount: 2,
          coinbaseCount: 0,
          incomeSat: 200_001,
          coinbaseSat: 0,
          expenseSat: 120_000,
          netSat: 80_001,
        },
      ],
    }),
    TOTALS,
  );
  assert.notEqual(monthlyChanged, base);
});

test('逐笔方向变化指纹立即不同', () => {
  const base = computeBtcBillFingerprint(bill(), TOTALS);
  const changed = computeBtcBillFingerprint(
    bill({ confirmedTxs: [tx({ direction: 'self' }), ...bill().confirmedTxs.slice(1)] }),
    TOTALS,
  );
  assert.notEqual(changed, base);
});

test('明细顺序打乱不影响指纹', () => {
  const base = computeBtcBillFingerprint(bill(), TOTALS);
  const reordered = computeBtcBillFingerprint(
    bill({ confirmedTxs: [...bill().confirmedTxs].reverse() }),
    TOTALS,
  );
  assert.equal(reordered, base);
});
