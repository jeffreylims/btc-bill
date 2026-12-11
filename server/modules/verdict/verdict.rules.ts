import type {
  AddressVerdict,
  VerdictKind,
} from '@shared/api.interface';

import type { VerdictRuleConfig } from './verdict.config';

const SECONDS_PER_DAY = 24 * 60 * 60;
const MAX_DISPLAY_DECIMALS = 9;

export type VerdictDirection = 'in' | 'out' | 'self' | null;

export interface VerdictTransactionInput {
  direction: VerdictDirection;
  inflowAtomic: number | string | null;
  outflowAtomic: number | string | null;
  blockTime: number | null;
  /** 系统奖励等特殊转入，不计入他人转账收入 */
  isSpecial?: boolean;
}

export interface VerdictInput {
  transactions: VerdictTransactionInput[];
  pendingCount: number;
  /** BTC 会返回待打包记录；其他链不轮询待打包 */
  pendingKnown?: boolean;
  balanceAtomic?: number | string | null;
  symbol?: string;
  decimals?: number;
}

const isVerdictDirection = (
  value: unknown,
): value is Exclude<VerdictDirection, null> =>
  value === 'in' || value === 'out' || value === 'self';

const parseAtomic = (value: unknown): bigint | null => {
  if (typeof value === 'number') {
    if (!Number.isInteger(value) || value < 0) {
      return null;
    }
    return BigInt(value);
  }
  if (typeof value === 'string') {
    return /^\d+$/.test(value) ? BigInt(value) : null;
  }
  return null;
};

const formatAtomicAmount = (
  value: bigint,
  decimals: number,
): string => {
  const safeDecimals = Math.max(0, Math.min(decimals, MAX_DISPLAY_DECIMALS));
  const unit = 10n ** BigInt(decimals);
  const whole = value / unit;
  const fraction = (value % unit)
    .toString()
    .padStart(decimals, '0')
    .slice(0, safeDecimals)
    .replace(/0+$/, '');

  return fraction === '' ? whole.toString() : `${whole}.${fraction}`;
};

const formatDataCompleteness = (missingFieldCount: number): string =>
  missingFieldCount > 0
    ? `缺 ${missingFieldCount} 项字段`
    : '字段齐全';

const buildVerdict = (
  kind: VerdictKind,
  headline: string,
  reasons: string[],
  missingFieldCount: number,
): AddressVerdict => ({
  verdict: kind,
  headline,
  reasons: reasons.filter((reason: string) => reason !== '').slice(0, 3),
  dataCompleteness: formatDataCompleteness(missingFieldCount),
});

export const createUnknownVerdict = (
  missingFieldCount: number = 1,
): AddressVerdict =>
  buildVerdict(
    'unknown',
    '暂无可核对的交易记录',
    [
      '接口未返回完整交易记录',
      '缺少可核对的笔数、方向或金额',
      '缺字段时不做行为归类',
    ],
    missingFieldCount,
  );

export const createTokenOnlyVerdict = (
  contractTransferCount: number,
): AddressVerdict =>
  buildVerdict(
    'unknown',
    '这些是代币转账，未计入主币账单',
    [
      `可见 ${contractTransferCount} 笔记录全部是代币或合约转账`,
      '本版只统计原生主币收付，代币金额不折算',
      '余额和主币转账仍照实展示',
    ],
    0,
  );

const formatDays = (days: number): string =>
  days === 0 ? '最近一笔就在今天' : `最近一笔在 ${days} 天前`;

const formatBalance = (
  balance: bigint | null,
  symbol: string | null,
  decimals: number | null,
): string => {
  if (balance === null || symbol === null || decimals === null) {
    return '余额暂缺';
  }
  return `余额 ${formatAtomicAmount(balance, decimals)} ${symbol}`;
};

function formatPendingText(
  pendingCount: number,
  totalCount: number,
  ratio: number,
): string {
  if (pendingCount === 0) {
    return '未确认 0 笔';
  }
  const safeRatio =
    Number.isFinite(ratio) && ratio > 0 && ratio <= 1 ? ratio : 0.5;
  const share = totalCount > 0 ? pendingCount / totalCount : 0;
  if (share >= safeRatio) {
    return `未确认 ${pendingCount} 笔，占可见记录 ${Math.round(share * 100)}%`;
  }
  return `未确认 ${pendingCount} 笔`;
}

export function evaluateVerdict(
  input: VerdictInput,
  config: VerdictRuleConfig,
  nowSeconds: number = Math.floor(Date.now() / 1000),
  unconfirmedRatio: number = 0.5,
): AddressVerdict {
  const transactions = input?.transactions;
  const pendingCount = input?.pendingCount;
  if (
    !Array.isArray(transactions) ||
    !Number.isInteger(pendingCount) ||
    pendingCount < 0 ||
    pendingCount > transactions.length
  ) {
    return createUnknownVerdict(1);
  }

  let inCount = 0;
  let outCount = 0;
  let selfCount = 0;
  let validCount = 0;
  let lastBlockTime: number | null = null;
  let totalIncome = 0n;
  let maxInflow = 0n;
  let missingFieldCount = 0;
  let missingCoreFieldCount = 0;
  let hasMissingCoreField = false;

  for (const tx of transactions) {
    if (tx === null) {
      missingFieldCount += 1;
      missingCoreFieldCount += 1;
      hasMissingCoreField = true;
      continue;
    }

    const directionValid = isVerdictDirection(tx.direction);
    const inflow = parseAtomic(tx.inflowAtomic);
    const outflow = parseAtomic(tx.outflowAtomic);

    if (!directionValid) {
      missingFieldCount += 1;
      missingCoreFieldCount += 1;
      hasMissingCoreField = true;
    }
    if (inflow === null) {
      missingFieldCount += 1;
      missingCoreFieldCount += 1;
      hasMissingCoreField = true;
    }
    if (outflow === null) {
      missingFieldCount += 1;
      missingCoreFieldCount += 1;
      hasMissingCoreField = true;
    }
    if (
      typeof tx.blockTime !== 'number' ||
      !Number.isFinite(tx.blockTime) ||
      tx.blockTime <= 0
    ) {
      missingFieldCount += 1;
    }

    if (
      !directionValid ||
      inflow === null ||
      outflow === null
    ) {
      continue;
    }

    validCount += 1;
    if (tx.direction === 'in') {
      inCount += 1;
      if (tx.isSpecial !== true) {
        totalIncome += inflow;
        if (inflow > maxInflow) {
          maxInflow = inflow;
        }
      }
    } else if (tx.direction === 'out') {
      outCount += 1;
    } else {
      selfCount += 1;
    }

    if (
      typeof tx.blockTime === 'number' &&
      Number.isFinite(tx.blockTime) &&
      tx.blockTime > 0
    ) {
      lastBlockTime =
        lastBlockTime === null
          ? tx.blockTime
          : Math.max(lastBlockTime, tx.blockTime);
    }
  }

  const balance = parseAtomic(input.balanceAtomic);
  const symbol =
    typeof input.symbol === 'string' && input.symbol.trim() !== ''
      ? input.symbol.trim()
      : null;
  const decimals =
    typeof input.decimals === 'number' &&
    Number.isInteger(input.decimals) &&
    input.decimals >= 0
      ? input.decimals
      : null;
  if (balance === null) {
    missingFieldCount += 1;
  }

  const totalCount = transactions.length;
  const balanceText = formatBalance(balance, symbol, decimals);
  const pendingKnown = input.pendingKnown === true;
  const pendingText = pendingKnown
    ? formatPendingText(pendingCount, totalCount, unconfirmedRatio)
    : '';
  const concentrationRatio =
    totalIncome > 0n
      ? Number(maxInflow) / Number(totalIncome)
      : null;
  const concentrationPercent =
    concentrationRatio === null
      ? null
      : Math.round(concentrationRatio * 100);
  const concentrationText =
    concentrationPercent === null
      ? ''
      : `最大单笔转入占总收入 ${concentrationPercent}%`;

  if (hasMissingCoreField) {
    return buildVerdict(
      'unknown',
      '交易字段不完整，暂不归类',
      [
        `可见交易 ${totalCount} 笔；${balanceText}`,
        `方向或金额字段有 ${missingCoreFieldCount} 项为空`,
        `已核对 ${validCount} 笔`,
      ],
      missingFieldCount,
    );
  }

  if (totalCount <= config.fresh.maxTxCount) {
    return buildVerdict(
      'fresh_address',
      '可见交易 0 笔',
      [
        balanceText,
        '没有已确认或待打包记录',
        pendingText,
      ],
      missingFieldCount,
    );
  }

  const flowParts = [
    `进账 ${inCount} 笔`,
    `转出 ${outCount} 笔`,
  ];
  if (selfCount > 0) {
    flowParts.push(`自转 ${selfCount} 笔`);
  }
  const flowText = flowParts.join('、');
  const daysSinceLastTx =
    lastBlockTime === null
      ? null
      : Math.max(
          0,
          Math.floor((nowSeconds - lastBlockTime) / SECONDS_PER_DAY),
        );
  const recentText =
    daysSinceLastTx === null
      ? '最近一笔时间暂缺'
      : formatDays(daysSinceLastTx);

  if (inCount >= 1 && outCount === 0) {
    return buildVerdict(
      'receiving_only',
      `只收不出：进账 ${inCount} 笔`,
      [
        `${flowText}；${recentText}`,
        [concentrationText, pendingText].filter(Boolean).join('；'),
        balanceText,
      ],
      missingFieldCount,
    );
  }

  if (outCount >= 1 && inCount === 0) {
    return buildVerdict(
      'sending_only',
      `只出不进：转出 ${outCount} 笔`,
      [
        `${flowText}；${recentText}`,
        pendingText,
        balanceText,
      ],
      missingFieldCount,
    );
  }

  if (daysSinceLastTx === null) {
    return buildVerdict(
      'unknown',
      '交易时间字段为空，暂不归类',
      [
        `可见交易 ${totalCount} 笔；${balanceText}`,
        `${flowText}；最近一笔时间暂缺`,
        [concentrationText, pendingText].filter(Boolean).join('；'),
      ],
      missingFieldCount,
    );
  }

  if (daysSinceLastTx >= config.longIdle.days) {
    return buildVerdict(
      'long_idle',
      `最近一笔在 ${daysSinceLastTx} 天前，可见 ${totalCount} 笔`,
      [
        `${flowText}；${recentText}`,
        [concentrationText, pendingText].filter(Boolean).join('；'),
        balanceText,
      ],
      missingFieldCount,
    );
  }

  if (
    concentrationRatio !== null &&
    concentrationRatio >= config.concentration.ratio
  ) {
    return buildVerdict(
      'concentrated_inflow',
      `最大单笔转入占总收入 ${concentrationPercent}%`,
      [
        `${flowText}；${recentText}`,
        pendingText,
        balanceText,
      ],
      missingFieldCount,
    );
  }

  return buildVerdict(
    'active_recent',
    `进账 ${inCount} 笔、转出 ${outCount} 笔，${recentText}`,
    [
      `${flowText}；${recentText}`,
      [concentrationText, pendingText].filter(Boolean).join('；'),
      balanceText,
    ],
    missingFieldCount,
  );
}
