import type { VerdictKind } from '@shared/api.interface';

export interface VerdictRuleConfig {
  fresh: {
    maxTxCount: number;
  };
  longIdle: {
    days: number;
  };
  suspicious: {
    concentrationRatio: number;
    pendingRatio: number;
  };
  confidence: Record<VerdictKind, number>;
}

export const VERDICT_RULES_CONFIG: VerdictRuleConfig = {
  fresh: {
    maxTxCount: 0,
  },
  longIdle: {
    days: 180,
  },
  suspicious: {
    concentrationRatio: 0.8,
    pendingRatio: 0.5,
  },
  confidence: {
    fresh_address: 0.3,
    active_normal: 0.9,
    long_idle: 0.7,
    receiving_only: 0.7,
    sending_only: 0.7,
    suspicious_pattern: 0.65,
    unknown: 0,
  },
};
