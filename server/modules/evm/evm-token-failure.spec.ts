import assert from 'node:assert/strict';
import test from 'node:test';

import type { TokenTx } from '@shared/api.interface';

import type { ReplayResult, ReplayTxDetail } from './evm-replay.client';
import type { DecodedTokenCall } from './token-call-decode';
import { decodeEvmTokenCall } from './token-call-decode';
import { buildEvmTokenFailure } from './evm-token-failure';

const SELF = '0xd8da6bf26964af9d7eed9e03e53415d37aa96045';
const OTHER = '0x2222222222222222222222222222222222222222';

function tx(over: Partial<TokenTx> = {}): TokenTx {
  return {
    hash: '0x' + 'a'.repeat(64),
    kind: 'failed',
    contractAddress: '0xdac17f958d2ee523a2206206994597c13d831ec7',
    tokenName: 'Tether USD',
    tokenSymbol: 'USDT',
    decimals: 6,
    amountAtomic: '1000000',
    amountDisplay: '1',
    counterparty: OTHER,
    from: SELF,
    to: OTHER,
    blockTime: 1700000000,
    blockHeight: 18000000,
    isError: true,
    failure: null,
    ...over,
  };
}

function detail(input: string): ReplayTxDetail {
  return {
    hash: '0x' + 'a'.repeat(64),
    from: SELF,
    to: OTHER,
    input,
    gas: '0x5208',
    blockNumber: 18000000,
    gasUsed: '0x5208',
    gasExhausted: false,
  };
}

const transferInput = `0xa9059cbb${'0'.repeat(24)}${OTHER.replace(/^0x/, '')}${'0'.repeat(40)}${'1000000'.padStart(64, '0')}`;

function replayReverted(category: string): ReplayResult {
  return {
    status: 'reverted',
    decoded: {
      category,
      selector: '0xe450d38c',
      rawMessage: null,
      panicCode: null,
      what: '合约按规则拒绝了这笔转账。',
      why: '解码出的回退原因。',
      action: '按回退说明核对参数。',
    },
  };
}

test('链上重放 + 余额不足：明确说出要转多少、当前余额多少', () => {
  const call: DecodedTokenCall = decodeEvmTokenCall(transferInput);
  const failure = buildEvmTokenFailure({
    tx: tx(),
    call,
    detail: detail(transferInput),
    replay: replayReverted('insufficient-allowance'),
    balanceAtomic: '120000',
  });
  assert.equal(failure.source, 'onchain');
  assert.equal(failure.category, 'insufficient-balance');
  assert.match(failure.reason, /1 USDT/);
  assert.match(failure.reason, /0\.12 USDT/);
  assert.match(failure.reason, /余额不够/);
  assert.match(failure.evidence.join('\n'), /当前可见余额 0\.12 USDT/);
});

test('链上重放 + 余额充足：按重放解码类别归类', () => {
  const call: DecodedTokenCall = decodeEvmTokenCall(transferInput);
  const failure = buildEvmTokenFailure({
    tx: tx(),
    call,
    detail: detail(transferInput),
    replay: replayReverted('insufficient-allowance'),
    balanceAtomic: '100000000',
  });
  assert.equal(failure.source, 'onchain');
  assert.equal(failure.category, 'insufficient-allowance');
  assert.match(failure.reason, /解码出的回退原因|合约按规则拒绝/);
});

test('重放取不到但余额不足：标 unavailable，仍给出余额不足判断', () => {
  const call: DecodedTokenCall = decodeEvmTokenCall(transferInput);
  const unavailable: ReplayResult = { status: 'unavailable', reason: 'no history' };
  const failure = buildEvmTokenFailure({
    tx: tx(),
    call,
    detail: detail(transferInput),
    replay: unavailable,
    balanceAtomic: '120000',
  });
  assert.equal(failure.source, 'unavailable');
  assert.equal(failure.category, 'insufficient-balance');
  assert.match(failure.reason, /链上失败原因本次没有取到/);
  assert.match(failure.reason, /0\.12 USDT/);
});

test('余额未取到：证据标注按输入判断，不编余额', () => {
  const call: DecodedTokenCall = decodeEvmTokenCall(transferInput);
  const unavailable: ReplayResult = { status: 'unavailable', reason: 'no history' };
  const failure = buildEvmTokenFailure({
    tx: tx(),
    call,
    detail: detail(transferInput),
    replay: unavailable,
    balanceAtomic: null,
  });
  assert.equal(failure.source, 'unavailable');
  assert.equal(failure.category, null);
  assert.match(failure.evidence.join('\n'), /余额未取到，按输入判断/);
});

test('交易详情取不到：标 unavailable，不编造 calldata 参数', () => {
  const failure = buildEvmTokenFailure({
    tx: tx(),
    call: decodeEvmTokenCall(null),
    detail: null,
    replay: null,
    balanceAtomic: null,
  });
  assert.equal(failure.source, 'unavailable');
  assert.match(failure.reason, /没有取到/);
});
