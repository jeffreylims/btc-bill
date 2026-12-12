import assert from 'node:assert/strict';
import test from 'node:test';

import { decodeEvmTokenCall } from './token-call-decode';

function addrWord(addr: string): string {
  const body = addr.toLowerCase().replace(/^0x/, '');
  return '0'.repeat(24) + body;
}

function uintWord(value: string): string {
  return BigInt(value).toString(16).padStart(64, '0');
}

test('transfer(address,uint256) 解出收款方与金额', () => {
  const to = '0x2222222222222222222222222222222222222222';
  const input = `0xa9059cbb${addrWord(to)}${uintWord('1000000')}`;
  const call = decodeEvmTokenCall(input);
  assert.equal(call.methodId, '0xa9059cbb');
  assert.equal(call.methodName, 'transfer(address,uint256)');
  assert.equal(call.to, to.toLowerCase());
  assert.equal(call.from, null);
  assert.equal(call.valueAtomic, '1000000');
});

test('transferFrom(address,address,uint256) 解出转出方、收款方与金额', () => {
  const from = '0x3333333333333333333333333333333333333333';
  const to = '0x4444444444444444444444444444444444444444';
  const input = `0x23b872dd${addrWord(from)}${addrWord(to)}${uintWord('5000000')}`;
  const call = decodeEvmTokenCall(input);
  assert.equal(call.methodId, '0x23b872dd');
  assert.equal(call.from, from.toLowerCase());
  assert.equal(call.to, to.toLowerCase());
  assert.equal(call.valueAtomic, '5000000');
});

test('approve(address,uint256) 解出被授权方与额度', () => {
  const spender = '0x5555555555555555555555555555555555555555';
  const input = `0x095ea7b3${addrWord(spender)}${uintWord('100000000')}`;
  const call = decodeEvmTokenCall(input);
  assert.equal(call.methodId, '0x095ea7b3');
  assert.equal(call.methodName, 'approve(address,uint256)');
  assert.equal(call.to, spender.toLowerCase());
  assert.equal(call.valueAtomic, '100000000');
});

test('空 input / 非 hex 返回空参数，不编造', () => {
  assert.equal(decodeEvmTokenCall(null).valueAtomic, '0');
  assert.equal(decodeEvmTokenCall(undefined).to, null);
  const unknown = decodeEvmTokenCall('0x12345678' + uintWord('1'));
  assert.equal(unknown.methodId, '0x12345678');
  assert.equal(unknown.methodName, '未知合约方法');
  assert.equal(unknown.valueAtomic, '0');
});
