import assert from 'node:assert/strict';
import test from 'node:test';

import { classifyTx } from './tx-classify';

test('含 coinbase 输入归类为挖矿奖励', () => {
  const r = classifyTx({
    inputs: [{ address: null, valueSat: 0, isCoinbase: true }],
    outputs: [{ address: 'bc1qreward', valueSat: 625_000_000 }],
  });
  assert.equal(r.txType, 'mining');
  assert.equal(r.humanReadable, '系统奖励（挖矿/打包）');
});

test('输入输出地址有交集归类为自转/找零', () => {
  const r = classifyTx({
    inputs: [{ address: 'bc1qa', valueSat: 100_000_000 }],
    outputs: [
      { address: 'bc1qa', valueSat: 40_000_000 },
      { address: 'bc1qb', valueSat: 59_000_000 },
    ],
  });
  assert.equal(r.txType, 'self-transfer');
  assert.equal(r.humanReadable, '自转/找零（资产仍在你的控制下）');
});

test('无自身输出归类为普通转账并带收款地址与金额', () => {
  const r = classifyTx({
    inputs: [{ address: 'bc1qa', valueSat: 100_000_000 }],
    outputs: [{ address: 'bc1qb', valueSat: 99_000_000 }],
  });
  assert.equal(r.txType, 'transfer');
  assert.equal(
    r.humanReadable,
    '普通转账：向 bc1qb 转移 0.99000000 BTC',
  );
});

test('多个收款方文案带“等 N 个地址”，金额为合计', () => {
  const r = classifyTx({
    inputs: [{ address: 'bc1qa', valueSat: 200_000_000 }],
    outputs: [
      { address: 'bc1qb', valueSat: 60_000_000 },
      { address: 'bc1qc', valueSat: 40_000_000 },
    ],
  });
  assert.equal(r.txType, 'transfer');
  assert.equal(
    r.humanReadable,
    '普通转账：向 bc1qb 等 2 个地址 转移 1.00000000 BTC',
  );
});

test('输出无有效地址时降级为只写金额', () => {
  const r = classifyTx({
    inputs: [{ address: 'bc1qa', valueSat: 100_000_000 }],
    outputs: [{ address: null, valueSat: 100_000_000 }],
  });
  assert.equal(r.txType, 'transfer');
  assert.equal(r.humanReadable, '普通转账：转移 0.00000000 BTC');
});
