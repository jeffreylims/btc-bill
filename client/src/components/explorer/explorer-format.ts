const SATS_PER_BTC = 100_000_000;

export const formatBtc = (sat: number): string =>
  (sat / SATS_PER_BTC).toFixed(8);

export const formatBtcWithUnit = (sat: number): string =>
  `${formatBtc(sat)} BTC`;

export const formatInt = (value: number): string =>
  value.toLocaleString('en-US');

export const formatDateTime = (iso: string | null): string => {
  if (!iso) {
    return '—';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
};

export const shortHash = (
  value: string,
  head = 8,
  tail = 6,
): string => {
  if (!value) {
    return '—';
  }
  if (value.length <= head + tail + 1) {
    return value;
  }
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
};

export const formatBytes = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '—';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const formatVsize = (vsize: number): string => `${formatInt(vsize)} vB`;

export const formatFee = (sat: number): string => `${formatInt(sat)} sat`;

export const formatFeeRate = (satPerVb: number): string =>
  `${satPerVb.toFixed(2)} sat/vB`;

export const formatPercent = (value: number): string =>
  `${(value * 100).toFixed(2)}%`;
