export { checkBtcAddress } from '@shared/btc-address';
export type { BtcAddressCheck, ParsedBtcAddress } from '@shared/btc-address';

const SATS_PER_BTC = 100_000_000;
const FIAT_FRACTION_DIGITS = 2;

export type FiatCurrency = 'USD' | 'CNY';

export function formatFiat(
  value: number,
  currency: FiatCurrency,
): string {
  const formatted = Math.abs(value).toLocaleString('zh-CN', {
    minimumFractionDigits: FIAT_FRACTION_DIGITS,
    maximumFractionDigits: FIAT_FRACTION_DIGITS,
  });
  const prefix = currency === 'USD' ? 'US$' : '¥';
  return `${value < 0 ? '-' : ''}${prefix} ${formatted}`;
}

export function satToBtc(sat: number): number {
  return sat / SATS_PER_BTC;
}

export function formatBtc(sat: number): string {
  const value = sat / SATS_PER_BTC;
  const formatted = Math.abs(value).toLocaleString('zh-CN', {
    minimumFractionDigits: 8,
    maximumFractionDigits: 8,
  });
  return value < 0 ? `-${formatted}` : formatted;
}

export function formatSignedBtc(sat: number): string {
  if (sat === 0) {
    return formatBtc(0);
  }
  return `${sat > 0 ? '+' : '-'}${formatBtc(Math.abs(sat))}`;
}

export function formatBtcPlain(sat: number): string {
  return (sat / SATS_PER_BTC).toFixed(8);
}

export function formatSignedBtcPlain(sat: number): string {
  if (sat === 0) {
    return formatBtcPlain(0);
  }
  return `${sat > 0 ? '+' : '-'}${formatBtcPlain(Math.abs(sat))}`;
}

export function shortenMiddle(value: string, head = 10, tail = 8): string {
  if (value.length <= head + tail + 1) {
    return value;
  }
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

const dateTimeFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function formatZhDateTime(date: Date): string {
  const parts = dateTimeFormatter.formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part: Intl.DateTimeFormatPart) => part.type === type)?.value ??
    '';
  const year = read('year');
  const month = read('month');
  const day = read('day');
  const hour = read('hour');
  const minute = read('minute');
  return `${year}-${month}-${day} ${hour}:${minute}`;
}

export function formatBlockTime(unixSeconds: number | null): string {
  if (unixSeconds === null) {
    return '待打包';
  }
  return formatZhDateTime(new Date(unixSeconds * 1000));
}

export function formatGeneratedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return formatZhDateTime(date);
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
  return new Date((unixSeconds + 8 * 60 * 60) * 1000)
    .toISOString()
    .slice(0, 7);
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

export function formatMempoolAge(
  mempoolSeenAt: number,
  nowMs: number,
): string {
  const seconds = Math.max(0, Math.floor(nowMs / 1000 - mempoolSeenAt));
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

