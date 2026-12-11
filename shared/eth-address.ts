import CryptoJS from 'crypto-js';

const ETH_ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;
const HEX_LETTER_PATTERN = /[a-fA-F]/u;

export interface EthAddressCheckSuccess {
  ok: true;
  address: string;
}

export interface EthAddressCheckFailure {
  ok: false;
  message: string;
}

export type EthAddressCheck = EthAddressCheckSuccess | EthAddressCheckFailure;

/** Keccak-256（以太坊口径，非 NIST SHA3），crypto-js 的 SHA3 即该实现 */
const keccak256Hex = (value: string): string =>
  CryptoJS.SHA3(value, { outputLength: 256 }).toString(CryptoJS.enc.Hex);

const isMixedCase = (body: string): boolean =>
  body !== body.toLowerCase() && body !== body.toUpperCase();

/** 按 EIP-55 复算大小写，返回首个不匹配的位置；-1 表示全部匹配 */
const checksumMismatchIndex = (body: string): number => {
  const hash = keccak256Hex(body.toLowerCase());
  const lower = body.toLowerCase();
  const upper = body.toUpperCase();
  for (let index = 0; index < body.length; index += 1) {
    const char = body.charAt(index);
    if (!HEX_LETTER_PATTERN.test(char)) {
      continue;
    }
    const expected =
      Number.parseInt(hash.charAt(index), 16) >= 8
        ? upper.charAt(index)
        : lower.charAt(index);
    if (char !== expected) {
      return index;
    }
  }
  return -1;
};

export function checkEthAddress(
  value: string,
  label = 'ETH',
): EthAddressCheck {
  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: false, message: `请先输入 ${label} 地址` };
  }
  if (!ETH_ADDRESS_PATTERN.test(trimmed)) {
    return {
      ok: false,
      message: `${label} 地址需要是 0x 开头、后面 40 位十六进制字符`,
    };
  }
  const body = trimmed.slice(2);
  if (isMixedCase(body) && checksumMismatchIndex(body) !== -1) {
    return {
      ok: false,
      message: `${label} 地址的大小写校验位对不上，多半是抄错了一个字符；也可以改用全小写地址`,
    };
  }
  return { ok: true, address: trimmed.toLowerCase() };
}
