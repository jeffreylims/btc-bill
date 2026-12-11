import assert from 'node:assert/strict';
import test from 'node:test';

import {
  btcFiatText,
  buildAccountTx,
  formatTxDate,
  shortHash,
} from './tx-view.builder.ts';
import type {
  AccountAddressBill,
  AccountTxItem,
  BtcAddressBill,
  BtcDirection,
} from '@shared/api.interface.ts';

const dec15 = Math.floor(Date.parse('2026-12-15T12:00:00+08:00') / 1000);

function tx(overrides: Partial<AccountTxItem> = {}): AccountTxItem {
  return {
    hash: '0x' + 'a'.repeat(64),
    direction: 'in',
    valueAtomic: '1000000',
    inflowAtomic: '1000000',
    outflowAtomic: '0',
    netAtomic: '1000000',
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
    blockHeight: 60_000_000,
    rawType: null,
    ...overrides,
  };
}

const bill: AccountAddressBill = {
  chain: 'tron',
  symbol: 'TRX',
  decimals: 6,
  address: 'TExampleAddress0000000000000000000000',
  balanceAtomic: '1000000',
  txCount: 1,
  failedCount: 0,
  contractTransferCount: 0,
  confirmedTxs: [],
  monthlySummaries: [],
  tipHeight: 60_000_000,
  tipLabel: '最新块高',
  feeLabel: '能量/带宽费',
  generatedAt: '2026-12-15T04:00:00.000Z',
  source: 'trongrid',
  truncated: false,
  dataSourceName: 'TRON',
  dataSourceUrl: '',
  scopeNotes: [],
  explorerTxUrlTemplate: null,
};

test('shortHash 保留头尾、中间省略', () => {
  const hash = '0x' + 'a'.repeat(40) + '0000' + 'b'.repeat(20);
  const out = shortHash(hash);
  // head=8 含 "0x" 两字符，故正文头 6 位、尾 6 位
  assert.match(out, /^0x[a-f0-9]{6}…[a-f0-9]{6}$/);
  assert.ok(out.startsWith('0x' + 'a'.repeat(6)));
  assert.ok(out.endsWith('b'.repeat(6)));
});

test('formatTxDate 输出上海日期 YYYY-MM-DD', () => {
  assert.equal(formatTxDate(dec15), '2026-12-15');
});

test('btcFiatText：无估值返回 null，有估值拼接美元与人民币', () => {
  const noFiat = { fiatValuation: null } as BtcAddressBill;
  assert.equal(btcFiatText(noFiat), null);

  const withFiat = {
    fiatValuation: {
      usd: 100,
      cny: 720,
      usdPerBtc: 60_000,
      usdCnyRate: 7.2,
      pricedAt: '2026-12-15T00:00:00.000Z',
    },
  } as BtcAddressBill;
  const text = btcFiatText(withFiat);
  assert.ok(text?.includes('100'));
  assert.ok(text?.includes('720'));
});

test('收入交易：金额 tone 为收入，带正号', () => {
  const view = buildAccountTx(tx(), bill);
  assert.equal(view.amount.tone, 'income');
  assert.ok(view.amount.signedDisplay.startsWith('+'));
  assert.equal(view.amount.raw, '1000000');
});

test('支出交易：金额 tone 为支出，带负号', () => {
  const view = buildAccountTx(
    tx({
      direction: 'out' as BtcDirection,
      outflowAtomic: '800000',
      netAtomic: '-800000',
    }),
    bill,
  );
  assert.equal(view.amount.tone, 'expense');
  assert.ok(view.amount.signedDisplay.startsWith('-'));
});

test('失败的转入交易：金额显示为占位，不展示伪收入', () => {
  const view = buildAccountTx(
    tx({ direction: 'in', isError: true, inflowAtomic: '1000000' }),
    bill,
  );
  assert.equal(view.amount.display, '—');
  assert.equal(view.amount.signedDisplay, '—');
});

test('合约/代币交易带合约徽标与备注', () => {
  const view = buildAccountTx(
    tx({ isContractTransfer: true, contractNote: 'USDT 转账（本版不计金额）' }),
    bill,
  );
  assert.equal(view.contractLabel, '合约/代币');
  assert.ok(view.badges.some((b) => b.label === '合约/代币'));
  assert.deepEqual(view.notes, ['USDT 转账（本版不计金额）']);
});
