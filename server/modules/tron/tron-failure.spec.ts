import assert from 'node:assert/strict';
import test from 'node:test';

import type { TokenTx, ViewFailure } from '@shared/api.interface';

import type { TronTxDetail } from './tron.types';
import { buildTronTokenFailure, decodeTronMessage } from './tron-failure';

function tx(over: Partial<TokenTx> = {}): TokenTx {
  return {
    hash: '0xtronhash',
    kind: 'failed',
    contractAddress: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
    tokenName: 'Tether USD',
    tokenSymbol: 'USDT',
    decimals: 6,
    amountAtomic: '1000000',
    amountDisplay: '1',
    counterparty: 'TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7',
    from: 'TBNafQuxJYNR2zoF2i6KQoKV86x66XwgSa',
    to: 'TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7',
    blockTime: 1700000000,
    blockHeight: 0,
    isError: true,
    failure: null,
    ...over,
  };
}

function detail(over: Partial<TronTxDetail> = {}): TronTxDetail {
  return {
    contractRet: 'REVERT',
    revert: true,
    trigger_info: {
      method: 'transfer(address _to,uint256 _value)',
      methodId: 'a9059cbb',
      contract_address: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
      parameter: { _to: 'TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7', _value: '1000000' },
    },
    contractData: { contract_address: 'TR7...', data: 'a9059cbb00' },
    ...over,
  };
}

test('OUT_OF_ENERGY 归能量不足，文案带转账金额与收款方', () => {
  const failure = buildTronTokenFailure({
    tx: tx(),
    detail: detail({ contractRet: 'OUT_OF_ENERGY', revert: false }),
  });
  assert.equal(failure.source, 'onchain');
  assert.equal(failure.category, 'out-of-energy');
  assert.match(failure.reason, /能量/);
  assert.match(failure.reason, /1 USDT/);
  assert.match(failure.reason, /TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7/);
  assert.match(failure.action, /TRX|feeLimit/);
});

test('REVERT 带 resMessage：直接翻链上原文，归 revert-message', () => {
  const message = Buffer.from('Insufficient balance').toString('hex');
  const failure = buildTronTokenFailure({
    tx: tx(),
    detail: detail({ resMessage: message }),
  });
  assert.equal(failure.source, 'onchain');
  assert.equal(failure.category, 'revert-message');
  assert.match(failure.reason, /Insufficient balance/);
  assert.match(failure.evidence.join('\n'), /方法/);
  assert.match(failure.evidence.join('\n'), /0xa9059cbb/);
});

test('REVERT 但 resMessage 为空：归 unknown，标注链上未给原因', () => {
  const failure = buildTronTokenFailure({
    tx: tx(),
    detail: detail({ resMessage: '' }),
  });
  assert.equal(failure.source, 'onchain');
  assert.equal(failure.category, 'unknown');
  assert.match(failure.reason, /链上没有留下可解码/);
});

test('详情取不到：标 unavailable，不编原因', () => {
  const failure = buildTronTokenFailure({ tx: tx(), detail: null });
  assert.equal(failure.source, 'unavailable');
  assert.equal(failure.category, null);
  assert.match(failure.reason, /没有取到/);
});

test('decodeTronMessage：hex 解 utf8，坏编码返回 null', () => {
  assert.equal(decodeTronMessage(Buffer.from('余额不足').toString('hex')), '余额不足');
  assert.equal(decodeTronMessage('zzzz'), null);
  assert.equal(decodeTronMessage(null), null);
});
