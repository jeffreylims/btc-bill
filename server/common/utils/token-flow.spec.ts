import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildTokenAsset,
  classifyEvmTokenTx,
  classifyTronTokenTx,
  emptyFlow,
  sortTokenAssets,
  type RawEvmTokenTx,
  type RawTronTokenTransfer,
} from './token-flow';

const ADDRESS = '0xd8da6bf26964af9d7eed9e03e53415d37aa96045';
const TRON_ADDRESS = 'TV6MuMXfmLbBqPZvBHdwFsDnQeVfnmiuSi';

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

function rawTron(overrides: Partial<RawTronTokenTransfer>): RawTronTokenTransfer {
  return {
    transaction_id: '0xtronhash',
    status: 0,
    block_ts: 1700000000123,
    from_address: TRON_ADDRESS,
    to_address: 'TXxxxxxx',
    quant: '5077534965',
    contract_address: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
    contractRet: 'SUCCESS',
    revert: false,
    approval_amount: '0',
    tokenInfo: {
      tokenId: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
      tokenAbbr: 'USDT',
      tokenName: 'Tether USD',
      tokenDecimal: '6',
    },
    ...overrides,
  };
}

test('TRC-20：转给他人归 out，地址原样保留，毫秒转秒', () => {
  const tx = classifyTronTokenTx(rawTron(), TRON_ADDRESS);
  assert.equal(tx.kind, 'out');
  assert.equal(tx.counterparty, 'TXxxxxxx');
  assert.equal(tx.tokenSymbol, 'USDT');
  assert.equal(tx.decimals, 6);
  assert.equal(tx.amountDisplay.replace(/,/g, ''), '5077.534965');
  assert.equal(tx.blockTime, 1700000000);
  // base58 地址区分大小写，不能被转小写
  assert.equal(tx.contractAddress, 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t');
});

test('TRC-20：收到转入归 in，对手方为转出方', () => {
  const tx = classifyTronTokenTx(
    rawTron({ from_address: 'TXsender', to_address: TRON_ADDRESS }),
    TRON_ADDRESS,
  );
  assert.equal(tx.kind, 'in');
  assert.equal(tx.counterparty, 'TXsender');
});

test('TRC-20：Approval 事件归授权，额度取自 approval_amount', () => {
  const tx = classifyTronTokenTx(
    rawTron({
      event_type: 'Approval',
      approval_amount: '100000000',
      quant: '0',
      to_address: 'TXspender',
    }),
    TRON_ADDRESS,
  );
  assert.equal(tx.kind, 'approve');
  assert.equal(tx.counterparty, 'TXspender');
  assert.equal(tx.amountAtomic, '100000000');
});

test('TRC-20：回执非成功 / revert / status 非 0 任一命中归 failed', () => {
  const failedRet = classifyTronTokenTx(
    rawTron({ contractRet: 'REVERT' }),
    TRON_ADDRESS,
  );
  assert.equal(failedRet.kind, 'failed');
  assert.equal(failedRet.isError, true);

  const failedRevert = classifyTronTokenTx(
    rawTron({ revert: true }),
    TRON_ADDRESS,
  );
  assert.equal(failedRevert.kind, 'failed');

  const failedStatus = classifyTronTokenTx(
    rawTron({ status: 1 }),
    TRON_ADDRESS,
  );
  assert.equal(failedStatus.kind, 'failed');
});

test('TRON 持仓保留 base58 地址大小写，不被强转小写', () => {
  const asset = buildTokenAsset(
    {
      contractAddress: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
      name: 'Tether USD',
      symbol: 'USDT',
      decimals: 6,
      balanceAtomic: '5077534965',
    },
    { keepAddressCase: true },
  );
  assert.equal(asset.contractAddress, 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t');
  // 既有口径：BigInt 整除截断小数部分，估值按整数计
  assert.equal(asset.usd, 5077);
});
