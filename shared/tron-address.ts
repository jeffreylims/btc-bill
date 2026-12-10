import { decodeBase58 } from './base58';

const TRON_ADDRESS_PATTERN = /^T[1-9A-HJ-NP-Za-km-z]{33}$/;
const TRON_ADDRESS_BYTES = 25;
const TRON_ADDRESS_VERSION = 0x41;
const TRON_HEX_LENGTH = 42;

export interface TronAddressCheckSuccess {
  ok: true;
  address: string;
  /** 41 开头的 21 字节 hex，用于和 TronGrid 的 owner_address / to_address 比较 */
  hex: string;
}

export interface TronAddressCheckFailure {
  ok: false;
  message: string;
}

export type TronAddressCheck =
  | TronAddressCheckSuccess
  | TronAddressCheckFailure;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte: number) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export function checkTronAddress(rawAddress: string): TronAddressCheck {
  const address = rawAddress.trim();
  if (!TRON_ADDRESS_PATTERN.test(address)) {
    return {
      ok: false,
      message: 'TRON 地址需要 T 开头、共 34 位 base58 字符。',
    };
  }

  const decoded = decodeBase58(address);
  if (
    decoded === null ||
    decoded.length !== TRON_ADDRESS_BYTES ||
    decoded[0] !== TRON_ADDRESS_VERSION
  ) {
    return {
      ok: false,
      message: 'TRON 地址格式不正确，请检查是否粘贴完整。',
    };
  }

  return {
    ok: true,
    address,
    hex: bytesToHex(decoded.slice(0, 21)),
  };
}

/** 把 TronGrid 返回的 41 开头 hex 统一成可比较的小写形式 */
export function normalizeTronHexAddress(rawAddress: string): string | null {
  const normalized = rawAddress.trim().toLowerCase().replace(/^0x/, '');
  if (
    normalized.length !== TRON_HEX_LENGTH ||
    !normalized.startsWith('41') ||
    !/^[0-9a-f]+$/.test(normalized)
  ) {
    return null;
  }
  return normalized;
}
