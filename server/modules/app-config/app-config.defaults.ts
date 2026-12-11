import type {
  AdminChainAvailability,
  AdminConfigSnapshot,
  AdminCopyConfig,
  AdminVerdictThresholds,
} from '@shared/api.interface';

export const DEFAULT_CHAIN_AVAILABILITY: AdminChainAvailability = {
  btc: 'open',
  eth: 'open',
  tron: 'open',
  sol: 'open',
  gram: 'open',
  bsc: 'open',
};

export const DEFAULT_VERDICT_THRESHOLDS: AdminVerdictThresholds = {
  freshMaxTxCount: 0,
  longIdleDays: 180,
  concentrationRatio: 0.8,
  unconfirmedRatio: 0.5,
};

export const DEFAULT_COPY_CONFIG: AdminCopyConfig = {
  disclaimer: '仅陈述链上已发生的事实，不代表风险判断，也不构成投资建议。',
  conclusionScopeLine: '基于最近一批可见记录（约最近 50 笔），不等于链上完整历史。',
  scopeNote:
    '基于最近一批可见记录（约最近 50 笔），不等于完整历史；只统计原生主币转账，不含代币、铭文等层叠资产；规则只陈述链上特征，不做身份定性。',
  unknownHeadline: '暂无可核对的交易记录',
  failureReasonUnavailable: '接口不提供',
};

export const DEFAULT_CONFIG_SNAPSHOT: AdminConfigSnapshot = {
  chains: DEFAULT_CHAIN_AVAILABILITY,
  thresholds: DEFAULT_VERDICT_THRESHOLDS,
  copy: DEFAULT_COPY_CONFIG,
  updatedAt: null,
  updatedBy: '',
};
