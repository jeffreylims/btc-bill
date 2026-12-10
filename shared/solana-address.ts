import { decodeBase58 } from './base58';

const SOLANA_ADDRESS_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export interface SolanaAddressCheckSuccess {
  ok: true;
  address: string;
}

export interface SolanaAddressCheckFailure {
  ok: false;
  message: string;
}

export type SolanaAddressCheck =
  | SolanaAddressCheckSuccess
  | SolanaAddressCheckFailure;

export function checkSolanaAddress(
  rawAddress: string,
): SolanaAddressCheck {
  const address = rawAddress.trim();
  if (!SOLANA_ADDRESS_PATTERN.test(address)) {
    return {
      ok: false,
      message: 'Solana 地址需要是 base58 公钥，长度通常为 32–44 位。',
    };
  }

  const decoded = decodeBase58(address);
  if (decoded === null || decoded.length !== 32) {
    return {
      ok: false,
      message: 'Solana 地址不是有效的 32 字节 base58 公钥。',
    };
  }

  return { ok: true, address };
}
