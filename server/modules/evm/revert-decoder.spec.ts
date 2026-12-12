import assert from 'node:assert/strict';
import test from 'node:test';

import { decodeRevert } from './revert-decoder';

function encodeErrorString(message: string): string {
  const payload = Buffer.from(message, 'utf8');
  const offset = '20'.padStart(64, '0');
  const lenHex = payload.length.toString(16).padStart(64, '0');
  const dataHex = payload.toString('hex').padEnd(
    Math.ceil(payload.length / 32) * 64,
    '0',
  );
  return `0x08c379a0${offset}${lenHex}${dataHex}`;
}

function encodePanic(code: number): string {
  return `0x4e487b71${code.toString(16).padStart(64, '0')}`;
}

test('余额不足字符串归类为 insufficient-balance', () => {
  const r = decodeRevert(encodeErrorString('transfer amount exceeds balance'));
  assert.equal(r.category, 'insufficient-balance');
  assert.equal(r.rawMessage, 'transfer amount exceeds balance');
  assert.equal(r.selector, '0x08c379a0');
  assert.ok(r.what.length > 0 && r.why.length > 0 && r.action.length > 0);
});

test('授权额度不足归类为 insufficient-allowance', () => {
  const r = decodeRevert(encodeErrorString('transfer amount exceeds allowance'));
  assert.equal(r.category, 'insufficient-allowance');
});

test('滑点超限归类为 slippage', () => {
  const r = decodeRevert(encodeErrorString('Too little received'));
  assert.equal(r.category, 'slippage');
});

test('交易过期归类为 expired', () => {
  const r = decodeRevert(encodeErrorString('Expired'));
  assert.equal(r.category, 'expired');
});

test('零地址 / 受限归类为 zero-or-restricted', () => {
  const r = decodeRevert(encodeErrorString('transfer to the zero address'));
  assert.equal(r.category, 'zero-or-restricted');
});

test('gas 耗尽优先判为 out-of-gas', () => {
  const r = decodeRevert(encodeErrorString('transfer amount exceeds balance'), true);
  assert.equal(r.category, 'out-of-gas');
});

test('Panic 错误记录原始码，归 unknown', () => {
  const r = decodeRevert(encodePanic(0x11));
  assert.equal(r.category, 'unknown');
  assert.equal(r.panicCode, 17);
  assert.equal(r.selector, '0x4e487b71');
});

test('空 revert data 归 unknown', () => {
  assert.equal(decodeRevert(null).category, 'unknown');
  assert.equal(decodeRevert('').category, 'unknown');
});

test('非标准选择器保留选择器并归 unknown', () => {
  const r = decodeRevert('0x12345678abcdef');
  assert.equal(r.category, 'unknown');
  assert.equal(r.selector, '0x12345678');
});

test('Uniswap 输出不足归 slippage（下划线错误词）', () => {
  const r = decodeRevert(encodeErrorString('UniswapV2Router: INSUFFICIENT_OUTPUT_AMOUNT'));
  assert.equal(r.category, 'slippage');
});

test('Uniswap 输入过多归 slippage（下划线错误词）', () => {
  const r = decodeRevert(encodeErrorString('UniswapV2Router: EXCESSIVE_INPUT_AMOUNT'));
  assert.equal(r.category, 'slippage');
});

test('Uniswap 输入金额不足归 insufficient-balance', () => {
  const r = decodeRevert(encodeErrorString('UniswapV2Router: INSUFFICIENT_INPUT_AMOUNT'));
  assert.equal(r.category, 'insufficient-balance');
});

test('标准自定义错误：InsufficientBalance 选择器归余额不足', () => {
  // ERC20InsufficientBalance(address,uint256,uint256) = 0xe450d38c
  const data = `0xe450d38c${'a'.repeat(64)}${'2'.repeat(64)}`;
  const r = decodeRevert(data);
  assert.equal(r.category, 'insufficient-balance');
  assert.equal(r.selector, '0xe450d38c');
  assert.equal(r.rawMessage, null);
});

test('标准自定义错误：InsufficientAllowance 选择器归授权不足', () => {
  // ERC20InsufficientAllowance(address,uint256,uint256) = 0xfb8f41b2
  const data = `0xfb8f41b2${'b'.repeat(64)}${'3'.repeat(64)}`;
  const r = decodeRevert(data);
  assert.equal(r.category, 'insufficient-allowance');
  assert.equal(r.selector, '0xfb8f41b2');
});

test('标准自定义错误：InvalidReceiver/InvalidSender 归受限地址', () => {
  const receiver = decodeRevert(`0xec442f05${'c'.repeat(64)}`);
  assert.equal(receiver.category, 'zero-or-restricted');
  const sender = decodeRevert(`0x96c6fd1e${'d'.repeat(64)}`);
  assert.equal(sender.category, 'zero-or-restricted');
});
