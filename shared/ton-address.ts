const FRIENDLY_PATTERN = /^[A-Za-z0-9_-]{48}$/;
const RAW_PATTERN = /^(-?\d{1,3}):([0-9a-fA-F]{64})$/;

const FLAG_NON_BOUNCEABLE = 0x11;
const FLAG_BOUNCEABLE = 0x51;

const BASE64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeBase64(input: string): Uint8Array | null {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of normalized) {
    const value = BASE64_ALPHABET.indexOf(char);
    if (value < 0) {
      return null;
    }
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  return new Uint8Array(bytes);
}

function encodeBase64(bytes: Uint8Array): string {
  let result = '';
  let buffer = 0;
  let bits = 0;
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 6) {
      bits -= 6;
      result += BASE64_ALPHABET[(buffer >> bits) & 0x3f];
    }
  }
  if (bits > 0) {
    result += BASE64_ALPHABET[(buffer << (6 - bits)) & 0x3f];
  }
  return result.replace(/\+/g, '-').replace(/\//g, '_');
}

function crc16(bytes: Uint8Array): number {
  let crc = 0;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc & 0xffff;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte: number) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function checksumOf(prefix: Uint8Array): number {
  const payload = new Uint8Array(34);
  payload.set(prefix, 0);
  return crc16(payload);
}

export interface TonAddressCheckSuccess {
  ok: true;
  /** 展示用地址：友好格式保持原样，原始格式保持 0:hex */
  address: string;
  /** 统一成 0:小写hex，用于上游请求与比较 */
  raw: string;
}

export interface TonAddressCheckFailure {
  ok: false;
  message: string;
}

export type TonAddressCheck = TonAddressCheckSuccess | TonAddressCheckFailure;

export function tonRawToFriendly(raw: string): string {
  const match = RAW_PATTERN.exec(raw.trim());
  if (!match) {
    return raw;
  }
  const workchain = Number(match[1]);
  const account = match[2].toLowerCase();
  const prefix = new Uint8Array(34);
  prefix[0] = FLAG_NON_BOUNCEABLE;
  prefix[1] = workchain < 0 ? 0xff : workchain & 0xff;
  for (let index = 0; index < 32; index += 1) {
    prefix[2 + index] = Number.parseInt(account.slice(index * 2, index * 2 + 2), 16);
  }
  const crc = checksumOf(prefix);
  const full = new Uint8Array(36);
  full.set(prefix, 0);
  full[34] = (crc >> 8) & 0xff;
  full[35] = crc & 0xff;
  return encodeBase64(full);
}

export function checkTonAddress(rawAddress: string): TonAddressCheck {
  const address = rawAddress.trim();
  if (!address) {
    return {
      ok: false,
      message: '请先填入 GRAM 地址。',
    };
  }

  const rawMatch = RAW_PATTERN.exec(address);
  if (rawMatch) {
    const workchain = rawMatch[1];
    if (workchain !== '0' && workchain !== '-1') {
      return {
        ok: false,
        message: 'GRAM 原始地址的工作链只能是 0 或 -1。',
      };
    }
    return {
      ok: true,
      address: `${workchain}:${rawMatch[2].toLowerCase()}`,
      raw: `${workchain}:${rawMatch[2].toLowerCase()}`,
    };
  }

  if (!FRIENDLY_PATTERN.test(address)) {
    return {
      ok: false,
      message:
        'GRAM 地址需要是 EQ / UQ 开头的 48 位地址，或 0: 开头的 66 位原始地址。',
    };
  }

  const decoded = decodeBase64(address);
  if (!decoded || decoded.length !== 36) {
    return {
      ok: false,
      message: 'GRAM 地址格式不对，请检查后重试。',
    };
  }

  const flag = decoded[0];
  if (flag !== FLAG_NON_BOUNCEABLE && flag !== FLAG_BOUNCEABLE) {
    return {
      ok: false,
      message: '这个地址不是 GRAM 主网地址（可能是测试网或其他网络）。',
    };
  }

  const workchain = decoded[1] === 0xff ? -1 : decoded[1];
  if (workchain !== 0 && workchain !== -1) {
    return {
      ok: false,
      message: 'GRAM 地址的工作链只能是 0 或 -1。',
    };
  }

  const payload = decoded.slice(0, 34);
  const expected = checksumOf(payload);
  const actual = (decoded[34] << 8) | decoded[35];
  if (expected !== actual) {
    return {
      ok: false,
      message: 'GRAM 地址校验位不对，请检查是否抄错或漏字符。',
    };
  }

  const account = toHex(decoded.slice(2, 34));
  return {
    ok: true,
    address,
    raw: `${workchain}:${account}`,
  };
}
