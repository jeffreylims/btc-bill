export { checkEthAddress } from '@shared/eth-address';
export type {
  EthAddressCheck,
  EthAddressCheckFailure,
  EthAddressCheckSuccess,
} from '@shared/eth-address';

const WEI_PER_ETH = 10n ** 18n;
const DEFAULT_FRACTION_DIGITS = 8;

function toBigInt(value: string): bigint {
  try {
    return BigInt(value);
  } catch {
    return 0n;
  }
}

function splitEth(wei: bigint, digits: number): {
  negative: boolean;
  whole: string;
  fraction: string;
} {
  const negative = wei < 0n;
  const abs = negative ? -wei : wei;
  const whole = (abs / WEI_PER_ETH).toLocaleString('zh-CN');
  const fraction = (abs % WEI_PER_ETH)
    .toString()
    .padStart(18, '0')
    .slice(0, digits)
    .replace(/0+$/, '');
  return { negative, whole, fraction };
}

export function formatEth(
  wei: string,
  digits = DEFAULT_FRACTION_DIGITS,
): string {
  const value = toBigInt(wei);
  const { negative, whole, fraction } = splitEth(value, digits);
  const prefix = negative ? '-' : '';
  if (value !== 0n && whole === '0' && fraction === '') {
    return `${prefix}<0.${'0'.repeat(digits - 1)}1`;
  }
  return fraction ? `${prefix}${whole}.${fraction}` : `${prefix}${whole}`;
}

export function formatSignedEth(
  wei: string,
  digits = DEFAULT_FRACTION_DIGITS,
): string {
  const value = toBigInt(wei);
  if (value === 0n) {
    return formatEth('0', digits);
  }
  return `${value > 0n ? '+' : '-'}${formatEth(
    (value < 0n ? -value : value).toString(),
    digits,
  )}`;
}

export function formatEthPlain(
  wei: string,
  digits = DEFAULT_FRACTION_DIGITS,
): string {
  const value = toBigInt(wei);
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const whole = (abs / WEI_PER_ETH).toString();
  const fraction = (abs % WEI_PER_ETH)
    .toString()
    .padStart(18, '0')
    .slice(0, digits);
  return `${negative ? '-' : ''}${whole}.${fraction}`;
}

export function formatSignedEthPlain(
  wei: string,
  digits = DEFAULT_FRACTION_DIGITS,
): string {
  const value = toBigInt(wei);
  if (value === 0n) {
    return formatEthPlain('0', digits);
  }
  return `${value > 0n ? '+' : '-'}${formatEthPlain(
    (value < 0n ? -value : value).toString(),
    digits,
  )}`;
}

export function isZeroWei(wei: string): boolean {
  return toBigInt(wei) === 0n;
}

export function formatGwei(wei: string): string {
  const value = Number(toBigInt(wei)) / 1e9;
  if (!Number.isFinite(value)) {
    return '0.00';
  }
  return value.toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatGasUsed(value: string): string {
  return toBigInt(value).toLocaleString('zh-CN');
}
