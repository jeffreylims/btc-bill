import { BtcAddressType } from './api.interface';

const BASE58_PATTERN = /^[13][1-9A-HJ-NP-Za-km-z]{25,34}$/;
const BECH32_PATTERN = /^bc1[02-9ac-hj-np-z]{11,71}$/i;

export interface ParsedBtcAddress {
  normalized: string;
  type: BtcAddressType;
}

export type BtcAddressCheck =
  | { ok: true; parsed: ParsedBtcAddress }
  | { ok: false; message: string };

export function checkBtcAddress(input: string): BtcAddressCheck {
  const address = input.trim();

  if (!address) {
    return { ok: false, message: '请输入 BTC 地址' };
  }

  if (BECH32_PATTERN.test(address)) {
    const normalized = address.toLowerCase();
    return {
      ok: true,
      parsed: {
        normalized,
        type: normalized.startsWith('bc1p') ? 'taproot' : 'segwit',
      },
    };
  }

  if (BASE58_PATTERN.test(address)) {
    return {
      ok: true,
      parsed: {
        normalized: address,
        type: address.startsWith('1') ? 'legacy' : 'p2sh',
      },
    };
  }

  return {
    ok: false,
    message:
      '地址格式不正确，请检查：支持 1 开头（Legacy）、3 开头（P2SH）、bc1 开头（SegWit / Taproot）的 BTC 主网地址。',
  };
}
