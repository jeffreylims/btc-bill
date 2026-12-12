import assert from 'node:assert/strict';
import test from 'node:test';
import { ServiceUnavailableException } from '@nestjs/common';

import { TronService } from './tron.service';

type TronAssembly = {
  parseAtomic: (value: unknown, field: string) => bigint;
  decodeHexMessage: (raw: string | undefined) => string | null;
};

function makeService(): TronAssembly {
  const fiatRate = { getUsdCnyRate: async () => null };
  return new TronService(
    {} as never,
    {} as never,
    fiatRate as never,
  ) as unknown as TronAssembly;
}

test('parseAtomic：空值按 0，数字/数字串转 bigint，非法抛不可用', () => {
  const svc = makeService();
  assert.equal(svc.parseAtomic(undefined, 'amount'), 0n);
  assert.equal(svc.parseAtomic(null, 'amount'), 0n);
  assert.equal(svc.parseAtomic(1234.7, 'amount'), 1234n);
  assert.equal(svc.parseAtomic('9000', 'amount'), 9000n);
  assert.throws(() => svc.parseAtomic(-2, 'amount'), ServiceUnavailableException);
  assert.throws(() => svc.parseAtomic('xyz', 'amount'), ServiceUnavailableException);
});

test('decodeHexMessage：合法 UTF-8 hex 解成文本，坏编码/非 hex 返回 null', () => {
  const svc = makeService();
  // 「世界」的 UTF-8 十六进制
  assert.equal(svc.decodeHexMessage('e4b896e7958c'), '世界');
  assert.equal(svc.decodeHexMessage(undefined), null);
  assert.equal(svc.decodeHexMessage('abc'), null);
  assert.equal(svc.decodeHexMessage('zz'), null);
  // 单独 0xff 不是合法 UTF-8，解码出替换字符，按 null 处理
  assert.equal(svc.decodeHexMessage('ff'), null);
});
