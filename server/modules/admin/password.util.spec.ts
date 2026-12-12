import assert from 'node:assert/strict';
import test from 'node:test';
import { scryptSync, randomBytes } from 'node:crypto';

import {
  hashPassword,
  validatePasswordStrength,
  verifyPassword,
} from './password.util.ts';

test('哈希后同口令可校验通过，错口令失败', async () => {
  const hash = await hashPassword('Admin2026!pass');
  assert.equal(await verifyPassword('Admin2026!pass', hash), true);
  assert.equal(await verifyPassword('wrong-pass-9', hash), false);
});

test('兼容旧三段格式 scrypt$salt$hash（默认参数）', async () => {
  const password = 'LegacyPass1';
  const salt = randomBytes(16).toString('base64url');
  const derived = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  const legacyStored = `scrypt$${salt}$${derived.toString('base64url')}`;
  assert.equal(await verifyPassword(password, legacyStored), true);
  assert.equal(await verifyPassword('not-the-password-2', legacyStored), false);
});

test('新哈希串带参数版本，七段格式', async () => {
  const hash = await hashPassword('Admin2026!pass');
  const parts = hash.split('$');
  assert.equal(parts.length, 7);
  assert.equal(parts[0], 'scrypt');
  assert.equal(parts[1], 'v1');
});

test('强度校验：弱口令 / 纯数字 / 纯字母被拦，字母加数字通过', () => {
  assert.ok(validatePasswordStrength('123456'));
  assert.ok(validatePasswordStrength('password'));
  assert.ok(validatePasswordStrength('12345678'));
  assert.ok(validatePasswordStrength('abcdefgh'));
  assert.ok(validatePasswordStrength('12345678'));
  assert.equal(validatePasswordStrength('Admin2026x'), null);
});

test('口令不得与账号名相同或包含账号名', () => {
  assert.ok(validatePasswordStrength('admin2026x', 'admin')); // 包含 admin
  assert.ok(validatePasswordStrength('Admin2026', 'admin')); // 等于 admin（忽略大小写）
  assert.equal(validatePasswordStrength('Admin2026x', 'operator'), null);
});
