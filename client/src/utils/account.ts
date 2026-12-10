export { checkTronAddress } from '@shared/tron-address';
export { checkSolanaAddress } from '@shared/solana-address';

const DEFAULT_FRACTION_DIGITS = 9;

function toBigInt(value: string): bigint {
  try {
    return BigInt(value);
  } catch {
    return 0n;
  }
}

function splitAtomic(
  value: bigint,
  decimals: number,
  digits: number,
): {
  negative: boolean;
  whole: string;
  fraction: string;
} {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const unit = 10n ** BigInt(decimals);
  const whole = (abs / unit).toLocaleString('zh-CN');
  const fraction = (abs % unit)
    .toString()
    .padStart(decimals, '0')
    .slice(0, digits)
    .replace(/0+$/, '');
  return { negative, whole, fraction };
}

export function formatAtomic(
  value: string,
  decimals: number,
  digits = DEFAULT_FRACTION_DIGITS,
): string {
  const fractionDigits = Math.min(Math.max(digits, 0), decimals);
  const parsed = toBigInt(value);
  const { negative, whole, fraction } = splitAtomic(
    parsed,
    decimals,
    fractionDigits,
  );
  const prefix = negative ? '-' : '';
  if (
    parsed !== 0n &&
    whole === '0' &&
    fraction === '' &&
    fractionDigits > 0
  ) {
    return `${prefix}<0.${'0'.repeat(fractionDigits - 1)}1`;
  }
  return fraction ? `${prefix}${whole}.${fraction}` : `${prefix}${whole}`;
}

export function formatSignedAtomic(
  value: string,
  decimals: number,
  digits = DEFAULT_FRACTION_DIGITS,
): string {
  const parsed = toBigInt(value);
  if (parsed === 0n) {
    return formatAtomic('0', decimals, digits);
  }
  return `${parsed > 0n ? '+' : '-'}${formatAtomic(
    (parsed < 0n ? -parsed : parsed).toString(),
    decimals,
    digits,
  )}`;
}

export function formatAtomicPlain(
  value: string,
  decimals: number,
  digits = DEFAULT_FRACTION_DIGITS,
): string {
  const fractionDigits = Math.min(Math.max(digits, 0), decimals);
  const parsed = toBigInt(value);
  const negative = parsed < 0n;
  const abs = negative ? -parsed : parsed;
  const unit = 10n ** BigInt(decimals);
  const whole = (abs / unit).toString();
  const fraction = (abs % unit)
    .toString()
    .padStart(decimals, '0')
    .slice(0, fractionDigits);
  return `${negative ? '-' : ''}${whole}.${fraction}`;
}

export function formatSignedAtomicPlain(
  value: string,
  decimals: number,
  digits = DEFAULT_FRACTION_DIGITS,
): string {
  const parsed = toBigInt(value);
  if (parsed === 0n) {
    return formatAtomicPlain('0', decimals, digits);
  }
  return `${parsed > 0n ? '+' : '-'}${formatAtomicPlain(
    (parsed < 0n ? -parsed : parsed).toString(),
    decimals,
    digits,
  )}`;
}

export function isZeroAtomic(value: string): boolean {
  return toBigInt(value) === 0n;
}

export function amountOrDash(
  value: string,
  decimals: number,
): string {
  return isZeroAtomic(value) ? '—' : formatAtomic(value, decimals);
}

export function resolvedExplorerUrl(
  template: string | null,
  hash: string,
): string | null {
  if (!template) {
    return null;
  }
  return template.replace('{hash}', hash);
}
