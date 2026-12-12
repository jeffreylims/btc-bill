import assert from 'node:assert/strict';
import test from 'node:test';
import { ServiceUnavailableException } from '@nestjs/common';

import type { GramMessage } from './gram.types';
import { GramService } from './gram.service';

type GramAssembly = {
  parseAtomic: (value: unknown, field: string) => bigint;
  isPlainMessage: (message: GramMessage) => boolean;
  sameAddress: (left: string | null | undefined, raw: string) => boolean;
  toUrlSafeHash: (hash: string) => string;
};

function makeService(): GramAssembly {
  return new GramService({} as never, {} as never) as unknown as GramAssembly;
}

test('parseAtomic：空/空串按 0，数字/数字串转 bigint，非法抛不可用', () => {
  const svc = makeService();
  assert.equal(svc.parseAtomic(undefined, 'value'), 0n);
  assert.equal(svc.parseAtomic(null, 'value'), 0n);
  assert.equal(svc.parseAtomic('  ', 'value'), 0n);
  assert.equal(svc.parseAtomic(3.9, 'value'), 3n);
  assert.equal(svc.parseAtomic('700', 'value'), 700n);
  assert.throws(() => svc.parseAtomic(-5, 'value'), ServiceUnavailableException);
  assert.throws(() => svc.parseAtomic('abc', 'value'), ServiceUnavailableException);
});

test('isPlainMessage：空 opcode 或 0x0 系算普通转账，其余算合约消息', () => {
  const svc = makeService();
  assert.equal(svc.isPlainMessage({}), true);
  assert.equal(svc.isPlainMessage({ opcode: '' }), true);
  assert.equal(svc.isPlainMessage({ opcode: '0x0' }), true);
  assert.equal(svc.isPlainMessage({ opcode: '0x000' }), true);
  assert.equal(svc.isPlainMessage({ opcode: '0x178d4519' }), false);
});

test('sameAddress：大小写不敏感比对，空值不算匹配', () => {
  const svc = makeService();
  assert.equal(svc.sameAddress('0:ABC', '0:abc'), true);
  assert.equal(svc.sameAddress('0:abc', '0:abc'), true);
  assert.equal(svc.sameAddress('0:abc', '0:def'), false);
  assert.equal(svc.sameAddress(null, '0:abc'), false);
});

test('toUrlSafeHash：base64 换成 URL 安全字符并去掉填充', () => {
  const svc = makeService();
  assert.equal(svc.toUrlSafeHash('abc+def/ghi='), 'abc-def_ghi');
  assert.equal(svc.toUrlSafeHash('lightvela'), 'lightvela');
});
