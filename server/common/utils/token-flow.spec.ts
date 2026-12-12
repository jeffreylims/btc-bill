import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildTokenAsset,
  classifyEvmTokenTx,
  emptyFlow,
  sortTokenAssets,
  type RawEvmTokenTx,
} from './token-flow';

const ADDRESS = '0xd8da6bf26964af9d7eed9e03e53415d37aa96045';

function rawTx(overrides: Partial<RawEvmTokenTx>): RawEvmTokenTx {
  return {
    hash: '0xabc',
    from: ADDRESS,
    to: '0x1111111111111111111111111111111111111111',
    contractAddress: '0xdac17f958d2ee523a2206206994597c13d831ec7',
    tokenName: 'Tether USD',
    tokenSymbol: 'USDT',
    tokenDecimal: '6',
    value: '1000000',
    blockNumber: '20000000',
    timeStamp: '1700000000',
    methodId: null,
    isError: '0',
    txreceipt_status: '1',
    ...overrides,
  };
}

test('转给他人归 out，对手方为收款地址', () => {
  const tx = classifyEvmTokenTx(rawTx({ from: ADDRESS, to: '0x2222' }), ADDRESS);
  assert.equal(tx.kind, 'out');
  assert.equal(tx.counterparty, '0x2222');
  assert.equal(tx.amountDisplay, '1');
});

test('收到他人转入归 in', () => {
  const tx = classifyEvmTokenTx(
    rawTx({ from: '0x3333', to: ADDRESS }),
    ADDRESS,
  );
  assert.equal(tx.kind, 'in');
  assert.equal(tx.counterparty, '0x3333');
});

test('approve 选择器归授权，对手方为被授权方', () => {
  const tx = classifyEvmTokenTx(
    rawTx({ methodId: '0x095ea7b3', to: '0x4444' }),
    ADDRESS,
  );
  assert.equal(tx.kind, 'approve');
  assert.equal(tx.counterparty, '0x4444');
});

test('失败交易单独归 failed，不按方向算', () => {
  const tx = classifyEvmTokenTx(
    rawTx({ isError: '1', txreceipt_status: '0', from: ADDRESS, to: '0x5555' }),
    ADDRESS,
  );
  assert.equal(tx.kind, 'failed');
  assert.equal(tx.isError, true);
});

test('稳定币按 1 USD 估值，非稳定币估值留空', () => {
  const usdt = buildTokenAsset({
    contractAddress: '0xdac17',
    name: 'Tether USD',
    symbol: 'USDT',
    decimals: 6,
    balanceAtomic: '1000000',
  });
  assert.equal(usdt.usd, 1);
  assert.equal(usdt.cny, null);
  assert.equal(usdt.fiatNote, null);

  const other = buildTokenAsset({
    contractAddress: '0xWETH',
    name: 'Wrapped Ether',
    symbol: 'WETH',
    decimals: 18,
    balanceAtomic: '1000000000000000000',
  });
  assert.equal(other.usd, null);
  assert.match(other.fiatNote ?? '', /价格暂未取到/);
});

test('有汇率时稳定币按 USD 折人民币；汇率无效或非稳定币则人民币留空', () => {
  const usdt = buildTokenAsset(
    {
      contractAddress: '0xdac17',
      name: 'Tether USD',
      symbol: 'USDT',
      decimals: 6,
      balanceAtomic: '6000000',
    },
    { usdCnyRate: 6.692041 },
  );
  // 6 USDT × 6.692041 ≈ 40.15
  assert.equal(usdt.usd, 6);
  assert.equal(usdt.cny, 40.15);

  const noRate = buildTokenAsset(
    {
      contractAddress: '0xdac17',
      name: 'Tether USD',
      symbol: 'USDT',
      decimals: 6,
      balanceAtomic: '1000000',
    },
    { usdCnyRate: null },
  );
  assert.equal(noRate.cny, null);

  const zeroRate = buildTokenAsset(
    {
      contractAddress: '0xdac17',
      name: 'Tether USD',
      symbol: 'USDT',
      decimals: 6,
      balanceAtomic: '1000000',
    },
    { usdCnyRate: 0 },
  );
  assert.equal(zeroRate.cny, null);

  // 非稳定币美元估值为空，人民币不得用汇率反推
  const weth = buildTokenAsset(
    {
      contractAddress: '0xWETH',
      name: 'Wrapped Ether',
      symbol: 'WETH',
      decimals: 18,
      balanceAtomic: '1000000000000000000',
    },
    { usdCnyRate: 6.69 },
  );
  assert.equal(weth.usd, null);
  assert.equal(weth.cny, null);
});

test('持仓按估值从高到低，估值为空按余额降序', () => {
  const low = buildTokenAsset({
    contractAddress: '0xa',
    name: 'A',
    symbol: 'USDT',
    decimals: 6,
    balanceAtomic: '1000000',
  });
  const high = buildTokenAsset({
    contractAddress: '0xb',
    name: 'B',
    symbol: 'USDT',
    decimals: 6,
    balanceAtomic: '50000000',
  });
  const sorted = sortTokenAssets([low, high]);
  assert.equal(sorted[0].contractAddress, '0xb');
});

test('空态两种状态文案必须区分，不能都显示 0', () => {
  const empty = emptyFlow('empty', 'ETH');
  const unavailable = emptyFlow('unavailable', 'ETH');
  assert.equal(empty.state, 'empty');
  assert.equal(unavailable.state, 'unavailable');
  assert.notEqual(empty.emptyText, unavailable.emptyText);
  assert.match(unavailable.emptyText, /数据源/);
  assert.match(empty.emptyText, /没有代币/);
});
