import { randomBytes, scrypt, timingSafeEqual } from 'crypto';
import { promisify } from 'util';

type ScryptOptions = { N: number; r: number; p: number };
type ScryptCallback = (err: Error | null, derived: Buffer) => void;

const scryptWithOptions = scrypt as (
  password: string,
  salt: string,
  keylen: number,
  options: ScryptOptions,
  callback: ScryptCallback,
) => void;

const scryptAsync = promisify(scryptWithOptions);

const KEY_LENGTH = 64;
// scrypt 算力参数：N（CPU/内存代价）、r（块大小）、p（并行度）；参数写进哈希串便于将来调强度
const SCRYPT_PARAMS: ScryptOptions = { N: 16384, r: 8, p: 1 };

interface StoredParts {
  salt: string;
  expected: Buffer;
  params: ScryptOptions;
}

async function derive(
  password: string,
  salt: string,
  params: ScryptOptions,
): Promise<Buffer> {
  return (await scryptAsync(password, salt, KEY_LENGTH, {
    N: params.N,
    r: params.r,
    p: params.p,
  })) as Buffer;
}

/** 解析旧三段格式 `scrypt$salt$hash`（默认参数）与新七段格式 `scrypt$v1$N$r$p$salt$hash` */
function parseStored(stored: string): StoredParts | null {
  const parts = stored.split('$');
  if (parts[0] !== 'scrypt') {
    return null;
  }
  // 旧格式：scrypt$salt$expected
  if (parts.length === 3) {
    const [, salt, expectedText] = parts;
    if (!salt || !expectedText) {
      return null;
    }
    return {
      salt,
      expected: Buffer.from(expectedText, 'base64url'),
      params: SCRYPT_PARAMS,
    };
  }
  // 新格式：scrypt$v1$N$r$p$salt$expected
  if (parts.length === 7) {
    const [, , nText, rText, pText, salt, expectedText] = parts;
    const N = Number(nText);
    const r = Number(rText);
    const p = Number(pText);
    if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) {
      return null;
    }
    if (!salt || !expectedText) {
      return null;
    }
    return {
      salt,
      expected: Buffer.from(expectedText, 'base64url'),
      params: { N, r, p },
    };
  }
  return null;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('base64url');
  const derived = await derive(password, salt, SCRYPT_PARAMS);
  const { N, r, p } = SCRYPT_PARAMS;
  return `scrypt$v1$${N}$${r}$${p}$${salt}$${derived.toString('base64url')}`;
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const parsed = parseStored(stored);
  if (!parsed) {
    return false;
  }
  const actual = await derive(password, parsed.salt, parsed.params);
  if (parsed.expected.length !== actual.length) {
    return false;
  }
  return timingSafeEqual(parsed.expected, actual);
}

const WEAK_PASSWORDS = new Set([
  '123456', 'password', 'password1', '12345678', 'qwerty', 'abc123',
  '111111', '123456789', 'admin', 'letmein', 'welcome', 'iloveyou',
  'dragon', 'monkey', '1234567', 'football', 'shadow', 'master',
  'sunshine', 'princess', '123123', '654321', '666666', '888888',
  'qazwsx', '1qaz2wsx', 'passw0rd', 'hello123', 'admin123',
]);

/**
 * 口令强度校验：返回错误消息；通过返回 null。
 * 长度由调用方校验，这里管复杂度、弱口令与账号名耦合。
 * @param username 可选账号名；传入后口令不得等于或包含账号名
 */
export function validatePasswordStrength(
  password: string,
  username?: string,
): string | null {
  const normalized = password.trim().toLowerCase();
  if (WEAK_PASSWORDS.has(normalized)) {
    return '口令过于常见，请换一个更难猜的组合';
  }
  if (!/[a-z]/i.test(password) || !/\d/.test(password)) {
    return '口令需同时包含字母和数字';
  }
  if (/^\d+$/.test(password) || /^[a-z]+$/i.test(password)) {
    return '口令不能是纯数字或纯字母';
  }
  const name = username?.trim().toLowerCase() ?? '';
  // 账号名短于 3 位不做包含判断，避免误伤；等于账号名一律拦
  if (name && (normalized === name || (name.length >= 3 && normalized.includes(name)))) {
    return '口令不能与账号名相同或包含账号名';
  }
  return null;
}

