const ETH_ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;

export interface EthAddressCheckSuccess {
  ok: true;
  address: string;
}

export interface EthAddressCheckFailure {
  ok: false;
  message: string;
}

export type EthAddressCheck = EthAddressCheckSuccess | EthAddressCheckFailure;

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
  return { ok: true, address: trimmed.toLowerCase() };
}
