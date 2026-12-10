import type {
  BtcDirection,
  ViewAddressLine,
  ViewAmount,
  ViewBadge,
  ViewTone,
} from '@shared/api.interface';
import {
  BTC_DIRECTION_LABELS,
} from '@shared/api.interface';

const SHANGHAI_OFFSET_SECONDS = 8 * 60 * 60;

export const FACTUAL_DISCLAIMER =
  '仅陈述链上已发生的事实，不代表风险判断，也不构成投资建议。';

export function toBigInt(value: string | number | null | undefined): bigint {
  if (value === null || value === undefined) {
    return 0n;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? BigInt(Math.trunc(value)) : 0n;
  }
  if (!/^-?\d+$/.test(value)) {
    return 0n;
  }
  return BigInt(value);
}

export function formatAtomic(
  value: bigint,
  decimals: number,
  digits = decimals,
): string {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const unit = 10n ** BigInt(decimals);
  const fractionDigits = Math.min(Math.max(digits, 0), decimals);
  const whole = (abs / unit).toLocaleString('zh-CN');
  const fraction = (abs % unit)
    .toString()
    .padStart(decimals, '0')
    .slice(0, fractionDigits)
    .replace(/0+$/, '');
  const prefix = negative ? '-' : '';
  if (abs !== 0n && whole === '0' && fraction === '' && fractionDigits > 0) {
    return `${prefix}<0.${'0'.repeat(fractionDigits - 1)}1`;
  }
  return fraction ? `${prefix}${whole}.${fraction}` : `${prefix}${whole}`;
}

export function toneForAmount(value: bigint): ViewTone {
  if (value > 0n) {
    return 'income';
  }
  if (value < 0n) {
    return 'expense';
  }
  return 'neutral';
}

export function makeAmount(
  rawValue: string | number | bigint,
  decimals: number,
  symbol: string,
  tone?: ViewTone,
): ViewAmount {
  const raw =
    typeof rawValue === 'bigint'
      ? rawValue
      : toBigInt(rawValue);
  const display = formatAtomic(raw < 0n ? -raw : raw, decimals);
  const signedDisplay =
    raw > 0n ? `+${display}` : raw < 0n ? `-${display}` : display;
  return {
    raw: raw.toString(),
    display,
    signedDisplay,
    symbol,
    tone: tone ?? toneForAmount(raw),
  };
}

export function makeUnsignedAmount(
  rawValue: string | number | bigint,
  decimals: number,
  symbol: string,
  tone: ViewTone = 'neutral',
): ViewAmount {
  const raw =
    typeof rawValue === 'bigint' ? rawValue : toBigInt(rawValue);
  const display = formatAtomic(raw < 0n ? -raw : raw, decimals);
  return {
    raw: raw.toString(),
    display,
    signedDisplay: display,
    symbol,
    tone,
  };
}

export function formatBlockTime(unixSeconds: number | null): string {
  if (unixSeconds === null) {
    return '待打包';
  }
  return formatDate(new Date(unixSeconds * 1000));
}

export function formatDate(date: Date): string {
  const shifted = new Date(date.getTime() + SHANGHAI_OFFSET_SECONDS * 1000);
  const iso = shifted.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
}

export function formatDateOnly(date: Date): string {
  const shifted = new Date(date.getTime() + SHANGHAI_OFFSET_SECONDS * 1000);
  return shifted.toISOString().slice(0, 10);
}

export function formatGeneratedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return formatDate(date);
}

export function formatMonthLabel(month: string): string {
  const [year, monthPart] = month.split('-');
  if (!year || !monthPart) {
    return month;
  }
  return `${year} 年 ${Number(monthPart)} 月`;
}

export function formatMonthKey(unixSeconds: number | null): string | null {
  if (unixSeconds === null) {
    return null;
  }
  return new Date((unixSeconds + SHANGHAI_OFFSET_SECONDS) * 1000)
    .toISOString()
    .slice(0, 7);
}

export function shortenMiddle(
  value: string,
  head = 10,
  tail = 8,
): string {
  if (value.length <= head + tail + 1) {
    return value;
  }
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

export function formatFiat(
  value: number,
  currency: 'USD' | 'CNY',
): string {
  const formatted = Math.abs(value).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const prefix = currency === 'USD' ? 'US$' : '¥';
  return `${value < 0 ? '-' : ''}${prefix} ${formatted}`;
}

export function directionLabel(
  direction: BtcDirection | null,
  isCoinbase = false,
  isSpecialInflow = false,
  isError = false,
): string {
  if (isCoinbase) {
    return '系统奖励';
  }
  if (direction === null) {
    return '未识别';
  }
  const base = BTC_DIRECTION_LABELS[direction];
  return isError ? `${base}（失败）` : base;
}

export function directionBadge(
  direction: BtcDirection | null,
  label: string,
): ViewBadge {
  const tone: ViewTone =
    direction === 'in'
      ? 'income'
      : direction === 'out'
        ? 'expense'
        : direction === 'self'
          ? 'self'
          : 'neutral';
  return { label, tone };
}

export function toneClassSuffix(tone: ViewTone): string {
  return tone;
}

export function addressLine(
  address: string,
  label: string,
  amount: string,
  isSelf: boolean,
): ViewAddressLine {
  return { address, label, amount, isSelf };
}

export function formatMempoolAge(
  mempoolSeenAt: number,
  nowMs: number,
): string {
  const seconds = Math.max(
    0,
    Math.floor(nowMs / 1000 - mempoolSeenAt),
  );
  if (seconds < 60) {
    return '不到 1 分钟';
  }
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return `${minutes} 分钟`;
  }
  const hours = Math.floor(minutes / 60);
  const restMinutes = minutes % 60;
  if (hours < 24) {
    return restMinutes > 0
      ? `${hours} 小时 ${restMinutes} 分钟`
      : `${hours} 小时`;
  }
  const days = Math.floor(hours / 24);
  const restHours = hours % 24;
  return restHours > 0 ? `${days} 天 ${restHours} 小时` : `${days} 天`;
}

export function isMempoolStale(
  mempoolSeenAt: number | null,
  nowMs: number,
): boolean {
  if (mempoolSeenAt === null) {
    return false;
  }
  return nowMs / 1000 - mempoolSeenAt >= 24 * 60 * 60;
}
