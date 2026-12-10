export interface VerdictRuleConfig {
  fresh: {
    maxTxCount: number;
  };
  longIdle: {
    days: number;
  };
  concentration: {
    ratio: number;
  };
}

export const VERDICT_RULES_CONFIG: VerdictRuleConfig = {
  fresh: {
    maxTxCount: 0,
  },
  longIdle: {
    days: 180,
  },
  concentration: {
    ratio: 0.8,
  },
};
