import assert from 'node:assert/strict';
import test from 'node:test';

import { checkEthAddress } from '../../../shared/eth-address.ts';

const VALID_CHECKSUM_ADDRESSES = [
  '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed',
  '0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359',
  '0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB',
  '0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb',
];

test('合法 EIP-55 混写地址通过，仍统一返回小写', () => {
  for (const address of VALID_CHECKSUM_ADDRESSES) {
    const result = checkEthAddress(address);
    assert.equal(result.ok, true);
    if (result.ok === true) {
      assert.equal(result.address, address.toLowerCase());
    }
  }
});

test('校验位错误拒绝并给出人话提示', () => {
  const broken = '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAeD';
  const result = checkEthAddress(broken);
  assert.equal(result.ok, false);
  if (result.ok === false) {
    assert.match(result.message, /校验位/u);
    assert.match(result.message, /抄错一位/u);
    assert.doesNotMatch(result.message, /undefined|NaN/u);
  }
});

test('全小写与全大写不强制校验位，均通过', () => {
  const lower = '0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed';
  const upper = '0x5AAEB6053F3E94C9B9A09F33669435E7EF1BEAED';
  assert.equal(checkEthAddress(lower).ok, true);
  assert.equal(checkEthAddress(upper).ok, true);
});

test('非法格式拒绝：缺 0x、长度不足、非十六进制、空值', () => {
  const invalid = [
    '5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed',
    '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeA',
    '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAeZ',
    '   ',
  ];
  for (const value of invalid) {
    const result = checkEthAddress(value);
    assert.equal(result.ok, false);
    if (result.ok === false) {
      assert.match(result.message, /地址/u);
    }
  }
});

test('BSC 标签沿用同一套校验', () => {
  const result = checkEthAddress(
    '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAeD',
    'BSC',
  );
  assert.equal(result.ok, false);
  if (result.ok === false) {
    assert.match(result.message, /^BSC 地址/u);
  }
});
