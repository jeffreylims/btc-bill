import type {
  AddressVerdict,
  VerdictKind,
  VerdictLevel,
} from '@shared/api.interface';

import type { VerdictRuleConfig } from './verdict.config';

const SECONDS_PER_DAY = 24 * 60 * 60;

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

const buildVerdict = (
  kind: VerdictKind,
  level: VerdictLevel,
  headline: string,
  reasons: string[],
  config: VerdictRuleConfig,
): AddressVerdict => ({
  verdict: kind,
  level,
  headline,
  reasons: reasons.slice(0, 3),
  confidence: config.confidence[kind],
});

export const createUnknownVerdict = (
  config: VerdictRuleConfig,
): AddressVerdict =>
  buildVerdict(
    'unknown',
    'unknown',
    '记录不足，暂时判断不了这个地址',
    [
      '接口没返回完整交易记录',
      '无法基于现有数据判断',
      '稍后刷新或换地址再试',
    ],
    config,
  );

const formatDays = (days: number | null): string => {
  if (days === null) {
    return '最近一笔时间暂缺';
  }
  return days === 0 ? '最近一笔就在今天' : `最近一笔在 ${days} 天前`;
};

export function evaluateVerdict(
  input: VerdictInput,
  config: VerdictRuleConfig,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): AddressVerdict {
  const transactions = input?.transactions;
  const pendingCount = input?.pendingCount;
  if (
    !Array.isArray(transactions) ||
    !Number.isInteger(pendingCount) ||
    pendingCount < 0 ||
    pendingCount > transactions.length
  ) {
    return createUnknownVerdict(config);
  }

  let inCount = 0;
  let outCount = 0;
  let lastBlockTime: number | null = null;
  let totalIncome = 0n;
  let maxInflow = 0n;

  for (const tx of transactions) {
    if (tx === null || !isVerdictDirection(tx.direction)) {
      return createUnknownVerdict(config);
    }
    const inflow = parseAtomic(tx.inflowAtomic);
    const outflow = parseAtomic(tx.outflowAtomic);
    if (inflow === null || outflow === null) {
      return createUnknownVerdict(config);
    }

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
    }

    if (
      typeof tx.blockTime === 'number' &&
      Number.isFinite(tx.blockTime) &&
      tx.blockTime > 0
    ) {
      lastBlockTime =
        lastBlockTime === null ? tx.blockTime : Math.max(lastBlockTime, tx.blockTime);
    }
  }

  const totalCount = transactions.length;
  if (totalCount <= config.fresh.maxTxCount) {
    return buildVerdict(
      'fresh_address',
      'unknown',
      '这是个几乎没有交易记录的新地址',
      [
        '可见交易记录为 0 笔',
        '没有历史可参考',
        '首次往来建议小额测试',
      ],
      config,
    );
  }

  const daysSinceLastTx =
    lastBlockTime === null
      ? null
      : Math.max(
          0,
          Math.floor((nowSeconds - lastBlockTime) / SECONDS_PER_DAY),
        );

  if (inCount >= 1 && outCount === 0) {
    return buildVerdict(
      'receiving_only',
      'caution',
      '只进不出，像是收款钱包，建议再核实',
      [
        `进账 ${inCount} 笔但没有一笔转出`,
        formatDays(daysSinceLastTx),
        '只进不出常见于收款钱包，也可能是归集地址，建议核实对方身份',
      ],
      config,
    );
  }

  if (outCount >= 1 && inCount === 0) {
    return buildVerdict(
      'sending_only',
      'caution',
      '只出不进，像是中转或已经停用',
      [
        `转出 ${outCount} 笔但没有进账`,
        formatDays(daysSinceLastTx),
        '只出不进常见于中转地址或弃用地址',
      ],
      config,
    );
  }

  if (daysSinceLastTx === null) {
    return createUnknownVerdict(config);
  }

  if (daysSinceLastTx >= config.longIdle.days) {
    return buildVerdict(
      'long_idle',
      'caution',
      '这个地址很久没动了，可能是沉睡地址',
      [
        `最近一笔已经是 ${daysSinceLastTx} 天前`,
        `可见期间进账 ${inCount} 笔、转出 ${outCount} 笔`,
        '长时间没活动，不代表有问题，只是参考价值有限',
      ],
      config,
    );
  }

  const concentrationRatio =
    totalIncome > 0n
      ? Number((maxInflow * 1000n) / totalIncome) / 1000
      : 0;
  const pendingRatio = pendingCount / totalCount;
  const suspiciousReasons: string[] = [];

  if (concentrationRatio >= config.suspicious.concentrationRatio) {
    suspiciousReasons.push(
      `最大一笔进账占总收入 ${Math.round(concentrationRatio * 100)}%`,
    );
  }
  if (pendingRatio >= config.suspicious.pendingRatio) {
    suspiciousReasons.push(`有 ${pendingCount} 笔还没确认`);
  }

  if (suspiciousReasons.length > 0) {
    return buildVerdict(
      'suspicious_pattern',
      'danger',
      '记录里有高风险特征，建议谨慎打钱',
      [
        ...suspiciousReasons,
        '这类集中或未确认特征需要留意，打钱前再核实',
      ],
      config,
    );
  }

  return buildVerdict(
    'active_normal',
    'safe',
    '有收有支、近期活跃，记录看起来正常',
    [
      `近期有进账也有转出，共 ${totalCount} 笔`,
      formatDays(daysSinceLastTx),
      '没有大额集中转入或大量未确认',
    ],
    config,
  );
}
