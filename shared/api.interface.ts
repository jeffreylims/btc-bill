/* 前后端共享的类型写在这里 */

export const CHAIN_KEYS = ['btc', 'eth', 'bsc', 'tron', 'sol', 'gram'] as const;
export type ChainKey = (typeof CHAIN_KEYS)[number];
export const isChainKey = (v: string): v is ChainKey =>
  (CHAIN_KEYS as readonly string[]).includes(v);

export interface ChainAddressHint {
  prefix: string;
  label: string;
}

export interface ChainConfig {
  key: ChainKey;
  name: string;
  symbol: string;
  fullName: string;
  addressLabel: string;
  /** 地址格式说明，用于输入框下方的提示 */
  addressFormat: string;
  /** BTC 等链的地址前缀提示，未开放链可为空 */
  addressHints: ChainAddressHint[];
  placeholder: string;
  /** 未开放链的明确提示，可用链为空字符串 */
  unavailableMessage: string;
  eyebrow: string;
  intro: string;
  /** 首页“先说清楚能看到什么”的链相关说明 */
  scopeNotes: string[];
  available: boolean;
  submitLabel: string;
  exampleAddress: string | null;
  /** 输入时用于自动切换链的前缀，按配置顺序匹配 */
  autoDetectPrefixes: string[];
  /** 可用链的账单路由模板，未开放链为 null */
  billPathTemplate: string | null;
  /** 链上数据源名称，用于页面与账单文档标注 */
  dataSourceName: string;
  /** 链上数据源基址；未接入数据源时为 null */
  dataSourceUrl: string | null;
  /** 交易哈希的区块浏览器模板，`{hash}` 会被替换；未接入时为 null */
  explorerTxUrlTemplate: string | null;
}

export interface ChainConfigList {
  chains: ChainConfig[];
}

export const VERDICT_KINDS = [
  'fresh_address',
  'active_recent',
  'long_idle',
  'receiving_only',
  'sending_only',
  'concentrated_inflow',
  'unknown',
] as const;
export type VerdictKind = (typeof VERDICT_KINDS)[number];
export const isVerdictKind = (v: string): v is VerdictKind =>
  (VERDICT_KINDS as readonly string[]).includes(v);
export const VERDICT_KIND_LABELS: Record<VerdictKind, string> = {
  fresh_address: '全新地址',
  active_recent: '有收有支',
  long_idle: '长期沉默',
  receiving_only: '只收不出',
  sending_only: '只出不进',
  concentrated_inflow: '单笔集中',
  unknown: '信息不足',
};

/** 地址行为事实概览，不包含身份定性或风险判断 */
export interface AddressVerdict {
  verdict: VerdictKind;
  /** 不超过 40 字的中文事实描述 */
  headline: string;
  /** 3 条以内可核对的事实 */
  reasons: string[];
  /** 必填字段完整度：字段齐全 / 缺 N 项字段 */
  dataCompleteness: string;
}

export const BTC_ADDRESS_TYPES = ['legacy', 'p2sh', 'segwit', 'taproot'] as const;
export type BtcAddressType = (typeof BTC_ADDRESS_TYPES)[number];
export const isBtcAddressType = (v: string): v is BtcAddressType =>
  (BTC_ADDRESS_TYPES as readonly string[]).includes(v);
export const BTC_ADDRESS_TYPE_LABELS: Record<BtcAddressType, string> = {
  legacy: 'Legacy（1 开头）',
  p2sh: 'P2SH（3 开头）',
  segwit: 'Native SegWit（bc1q 开头）',
  taproot: 'Taproot（bc1p 开头）',
};
export const BTC_ADDRESS_TYPE_SHORT_LABELS: Record<BtcAddressType, string> = {
  legacy: 'Legacy',
  p2sh: 'P2SH',
  segwit: 'Native SegWit',
  taproot: 'Taproot',
};

export const BTC_DIRECTIONS = ['in', 'out', 'self'] as const;
export type BtcDirection = (typeof BTC_DIRECTIONS)[number];
export const isBtcDirection = (v: string): v is BtcDirection =>
  (BTC_DIRECTIONS as readonly string[]).includes(v);
export const BTC_DIRECTION_LABELS: Record<BtcDirection, string> = {
  in: '收入',
  out: '支出',
  self: '自转',
};

export const BTC_DATA_SOURCES = ['mempool.space', 'blockstream.info'] as const;
export type BtcDataSource = (typeof BTC_DATA_SOURCES)[number];
export const isBtcDataSource = (v: string): v is BtcDataSource =>
  (BTC_DATA_SOURCES as readonly string[]).includes(v);

export const BTC_FEE_BEARERS = ['self', 'counterparty', 'none'] as const;
export type BtcFeeBearer = (typeof BTC_FEE_BEARERS)[number];
export const BTC_FEE_BEARER_LABELS: Record<BtcFeeBearer, string> = {
  self: '本地址支付',
  counterparty: '付款方支付',
  none: '不涉及转账手续费',
};

/** 一笔交易的输入或输出地址 */
export interface BtcTxAddress {
  address: string;
  type: BtcAddressType;
  valueSat: number;
  /** 是否就是本次查询的地址 */
  isSelf: boolean;
}

export type BtcTxInputAddress = BtcTxAddress;
export type BtcTxOutputAddress = BtcTxAddress;

/** 单笔交易对该地址的现金流，全部为聪（sat） */
export interface BtcTxItem {
  txid: string;
  direction: BtcDirection;
  /** 转入该地址的金额合计（vout） */
  inflowSat: number;
  /** 从该地址花出的金额合计（vin.prevout），含手续费 */
  outflowSat: number;
  /** 自转时转回该地址的找零金额，其他方向为 0 */
  changeSat: number;
  /** inflowSat - outflowSat，负数表示净流出 */
  netSat: number;
  /** 该笔交易的链上手续费，发送方支付 */
  feeSat: number;
  /** 手续费由谁承担：本地址发出时为本地址，纯收入时为付款方，coinbase 为无 */
  feeBearer: BtcFeeBearer;
  /** 是否为区块出块奖励（coinbase），奖励由系统新发行，不是他人转账 */
  isCoinbase: boolean;
  /** 未确认交易是否带 RBF 信号（输入 sequence < 0xfffffffe），可能被更高手续费交易替换 */
  rbfSignaled: boolean;
  confirmed: boolean;
  /** 已确认数，待打包为 0 */
  confirmations: number;
  /** 输入地址及类型，按本地址优先、金额降序 */
  inputAddresses: BtcTxInputAddress[];
  /** 输出地址及类型，按本地址优先、金额降序 */
  outputAddresses: BtcTxOutputAddress[];
  /** 区块时间，Unix 秒；待打包为 null */
  blockTime: number | null;
  blockHeight: number | null;
  /** 上游能提供时，交易首次进入待打包池的 Unix 秒；无法提供为 null */
  mempoolSeenAt: number | null;
}

export interface BtcAddressStats {
  fundedSat: number;
  spentSat: number;
  txCount: number;
  /** 当前未花费的收款笔数（UTXO 数量） */
  utxoCount: number;
}

export interface BtcMonthlySummary {
  /** YYYY-MM，按 Asia/Shanghai 归月 */
  month: string;
  /** 已确认交易笔数，含系统奖励交易 */
  txCount: number;
  /** 其中区块出块奖励笔数 */
  coinbaseCount: number;
  /** 他人转账到账合计，不含系统奖励 */
  incomeSat: number;
  /** 区块出块奖励合计，不是转账收入 */
  coinbaseSat: number;
  expenseSat: number;
  /** 转账到账 + 系统奖励 − 扣款 */
  netSat: number;
}

export interface BtcFiatValuation {
  /** 当前余额折算美元，保留 2 位小数 */
  usd: number;
  /** 当前余额折算人民币，保留 2 位小数 */
  cny: number;
  /** 本次估值使用的 BTC 美元价格 */
  usdPerBtc: number;
  /** 本次估值使用的 USD/CNY 汇率 */
  usdCnyRate: number;
  /** 价格获取时间，ISO 时间 */
  pricedAt: string;
}

export interface BtcAddressBill {
  chain: 'btc';
  address: string;
  /** 上游失败时回退到过期缓存，此时为 true */
  stale?: boolean;
  /** 回退到过期缓存时，缓存写入距今的秒数 */
  cachedAgeSeconds?: number;
  addressType: BtcAddressType;
  chainStats: BtcAddressStats;
  mempoolStats: BtcAddressStats;
  balanceSat: number;
  /** 价格不可用时为 null，前端整行隐藏 */
  fiatValuation: BtcFiatValuation | null;
  confirmedTxs: BtcTxItem[];
  pendingTxs: BtcTxItem[];
  monthlySummaries: BtcMonthlySummary[];
  /** 当前链顶高度，用于确认数 */
  tipHeight: number;
  /** ISO 时间 */
  generatedAt: string;
  source: BtcDataSource;
  /** 上游统计总数超过本批返回条数，说明还有更多记录未展示 */
  truncated: boolean;
  /** 链上数据源名称，用于页面与账单文档标注 */
  dataSourceName: string;
}

export const ETH_DATA_SOURCES = ['routescan', 'bscscan'] as const;
export type EthDataSource = (typeof ETH_DATA_SOURCES)[number];

/** 复用同一套 EVM 口径（余额 / 交易 / gas / 月度）的链 */
export const EVM_CHAIN_KEYS = ['eth', 'bsc'] as const;
export type EvmChainKey = (typeof EVM_CHAIN_KEYS)[number];

/** 单笔 ETH 交易对该地址的现金流，金额单位均为 wei 字符串 */
export interface EthTxItem {
  hash: string;
  direction: BtcDirection;
  /** 交易原始转账金额，失败时也保留链上声明值 */
  valueWei: string;
  /** 实际转入该地址的金额；失败交易为 0 */
  inflowWei: string;
  /** 实际从该地址扣掉的金额，含本地址支付的 gas；失败交易只算 gas */
  outflowWei: string;
  netWei: string;
  gasFeeWei: string;
  feeBearer: BtcFeeBearer;
  /** 带合约方法调用的成功转入，如空投 / 合约派发；接口不提供空投标记 */
  isSpecialInflow: boolean;
  /** Routescan 的 isError=1 或 txreceipt_status=0 */
  isError: boolean;
  confirmations: number;
  from: string;
  to: string | null;
  gasLimit: string;
  gasUsed: string;
  gasPriceWei: string;
  blockTime: number;
  blockHeight: number;
  nonce: string;
  methodId: string | null;
  /** Routescan 解析出的方法签名，接口未提供时 null */
  functionName: string | null;
  /** 原始 calldata，接口未提供时 null */
  input: string | null;
  /** 链上重放结果；仅 EVM 失败交易由服务层补挂，未重放为 undefined */
  replay?: ReplayFailureInfo | null;
}

/** 失败原因来源：onchain=链上重放取到 revert；unavailable=重放取不到；heuristic=仅方法名推测 */
export type FailureSource = 'onchain' | 'unavailable' | 'heuristic';

/** 链上重放并解码后的失败原因，服务层把 ReplayResult 拍平成这个结构挂到交易上 */
export interface ReplayFailureInfo {
  status: 'reverted' | 'unavailable' | 'not-reproduced';
  category: string | null;
  selector: string | null;
  rawMessage: string | null;
  panicCode: number | null;
  what: string;
  why: string;
  action: string;
}

export interface EthMonthlySummary {
  /** YYYY-MM，按 Asia/Shanghai 归月 */
  month: string;
  /** 成功的交易笔数，含自转与特殊转入 */
  txCount: number;
  /** 失败的交易笔数，不计入金额 */
  failedCount: number;
  /** 他人普通转入合计，不含自转与特殊转入 */
  incomeWei: string;
  /** 带合约方法调用的成功转入合计，如空投 / 合约派发；接口不提供空投标记 */
  specialInflowWei: string;
  specialInflowCount: number;
  /** 本地址转给他人的实际扣款，含本地址支付的 gas；自转本金不计入 */
  expenseWei: string;
  /** 成功自转笔数与本金合计，不计入收入 / 支出 */
  selfCount: number;
  selfWei: string;
  /** 本地址实际支付的 gas 合计，含自转与失败交易 */
  gasFeeWei: string;
  /** 每笔实际净变化之和；自转只体现 gas 支出 */
  netWei: string;
}

export interface EthAddressBill {
  chain: EvmChainKey;
  address: string;
  /** 上游失败时回退到过期缓存，此时为 true */
  stale?: boolean;
  /** 回退到过期缓存时，缓存写入距今的秒数 */
  cachedAgeSeconds?: number;
  /** 全量余额，十进制 wei 字符串 */
  balanceWei: string;
  /** 本次返回的交易笔数（最多 50 笔） */
  txCount: number;
  /** 其中失败交易笔数 */
  failedCount: number;
  confirmedTxs: EthTxItem[];
  monthlySummaries: EthMonthlySummary[];
  /** 代币持仓与流水；主币余额 / 到账 / 扣款不含代币 */
  tokenFlow: TokenFlow;
  tipHeight: number;
  /** ISO 时间 */
  generatedAt: string;
  source: EthDataSource;
  /** 上游还有更多记录时 true */
  truncated: boolean;
  dataSourceName: string;
  dataSourceUrl: string;
}

export const ACCOUNT_CHAIN_KEYS = ['tron', 'sol', 'gram'] as const;
export type AccountChainKey = (typeof ACCOUNT_CHAIN_KEYS)[number];
export const isAccountChainKey = (v: string): v is AccountChainKey =>
  (ACCOUNT_CHAIN_KEYS as readonly string[]).includes(v);

/** TRON / Solana 的费用拆项，金额为最小单位字符串 */
export interface AccountFeePart {
  label: string;
  atomic: string;
}

/** TRON / Solana 单笔交易对该地址的现金流，金额单位均为最小单位字符串 */
export interface AccountTxItem {
  hash: string;
  /** 无法从接口判断方向时为 null，例如仅看到代币合约调用 */
  direction: BtcDirection | null;
  /** 链上声明的原生主币转账金额 */
  valueAtomic: string;
  /** 实际转入该地址的原生主币金额 */
  inflowAtomic: string;
  /** 实际从该地址扣掉的金额，含本地址支付的费用 */
  outflowAtomic: string;
  netAtomic: string;
  feeAtomic: string;
  feeBearer: BtcFeeBearer;
  /** 费用拆项，如 TRON 的能量费 / 带宽费；接口不提供时为 null */
  feeParts: AccountFeePart[] | null;
  /** 交易执行失败；转账金额不计到账，本地址支付的费用仍计入扣款 */
  isError: boolean;
  /** 合约 / 代币转账，本版不纳入金额 */
  isContractTransfer: boolean;
  /** 给用户看的合约/代币说明；不是合约转账时为 null */
  contractNote: string | null;
  /** 原始执行状态，如 SUCCESS / OUT_OF_ENERGY / FAILED */
  statusText: string;
  /** 失败原因；接口不提供或解码失败时为 null */
  failureReason: string | null;
  confirmations: number;
  from: string | null;
  to: string | null;
  /** 合约地址或程序地址；接口不提供时为 null */
  contractAddress: string | null;
  /** Unix 秒 */
  blockTime: number;
  /** TRON 为区块高度，Solana 为 slot */
  blockHeight: number;
  /** 原始合约类型 / 程序标识，便于排查 */
  rawType: string | null;
}

export interface AccountMonthlySummary {
  /** YYYY-MM，按 Asia/Shanghai 归月 */
  month: string;
  /** 成功的交易笔数，含合约/代币转账 */
  txCount: number;
  /** 失败的交易笔数，不计入金额 */
  failedCount: number;
  /** 他人转到本地址的原生主币合计 */
  incomeAtomic: string;
  /** 本地址转出的实际扣款，含本地址支付的费用；自转本金不计入 */
  expenseAtomic: string;
  /** 成功自转笔数与本金合计，不计入收入 / 支出 */
  selfCount: number;
  selfAtomic: string;
  /** 本地址实际支付的费用合计，含自转与失败交易 */
  feeAtomic: string;
  /** 每笔实际净变化之和；自转只体现费用支出 */
  netAtomic: string;
}

export interface AccountAddressBill {
  chain: AccountChainKey;
  /** 展示用链名，如 TRON / SOL */
  symbol: string;
  /** 上游失败时回退到过期缓存，此时为 true */
  stale?: boolean;
  /** 回退到过期缓存时，缓存写入距今的秒数 */
  cachedAgeSeconds?: number;
  /** 主币最小单位换算位数，TRON 为 6，Solana 与 GRAM 为 9 */
  decimals: number;
  address: string;
  /** 全量余额，最小单位字符串 */
  balanceAtomic: string;
  /** 本次返回的交易笔数（最多 50 笔） */
  txCount: number;
  /** 其中失败交易笔数 */
  failedCount: number;
  /** 其中合约/代币转账笔数 */
  contractTransferCount: number;
  confirmedTxs: AccountTxItem[];
  monthlySummaries: AccountMonthlySummary[];
  /** 代币持仓与流水；主币余额 / 到账 / 扣款不含代币 */
  tokenFlow: TokenFlow;
  /** TRON 为最新块高，Solana 为最新 slot */
  tipHeight: number;
  /** 链顶字段的展示名称 */
  tipLabel: string;
  /** 费用的展示名称 */
  feeLabel: string;
  /** ISO 时间 */
  generatedAt: string;
  source: string;
  /** 上游还有更多记录时 true */
  truncated: boolean;
  dataSourceName: string;
  dataSourceUrl: string;
  scopeNotes: string[];
  explorerTxUrlTemplate: string | null;
}

export type ChainAddressBill =
  | BtcAddressBill
  | EthAddressBill
  | AccountAddressBill;

/** 只包含待打包信息的轻量快照，用于账单页轮询 */
export interface BtcMempoolSnapshot {
  address: string;
  /** 当前待打包池里的交易哈希 */
  pendingTxids: string[];
  /** 地址的待打包交易总数 */
  mempoolTxCount: number;
  /** ISO 时间 */
  generatedAt: string;
  source: BtcDataSource;
}

export interface AdminLoginRequest {
  username: string;
  password: string;
}

export interface AdminSessionInfo {
  username: string;
  /** ISO 时间 */
  expiresAt: string;
  /** 初始口令未修改时必须先改密，才能进入后台功能页 */
  mustChangePassword: boolean;
}

export interface AdminLoginResult {
  /** 后台会话 token，只用于 Authorization: Bearer，不写 Cookie */
  token: string;
  session: AdminSessionInfo;
}

/** 改密后旧 token 一律失效，返回重新签发的新 token */
export type AdminChangePasswordResult = AdminLoginResult;

/** 后台签发的对外 API key 概要，明文 key 只在创建时返回一次 */
export interface AdminApiKeySummary {
  id: string;
  name: string;
  /** 脱敏展示：前缀…末四位 */
  maskedKey: string;
  /** 每分钟调用上限 */
  quotaPerMinute: number;
  /** 累计调用上限，0 表示不限 */
  quotaTotal: number;
  usedTotal: number;
  lastUsedAt: string | null;
  revoked: boolean;
  revokedAt: string | null;
  createdAt: string;
  createdBy: string;
}

export interface AdminApiKeyList {
  items: AdminApiKeySummary[];
}

export interface AdminCreateApiKeyRequest {
  name: string;
  quotaPerMinute: number;
  /** 0 表示累计不限 */
  quotaTotal: number;
}

export interface AdminCreateApiKeyResult {
  /** 明文 key，只在这一刻返回，之后不可再查 */
  key: string;
  item: AdminApiKeySummary;
}

export interface AdminChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

/** 后台查询记录，金额单位为聪 */
export interface AdminQueryRecord {
  id: string;
  address: string;
  success: boolean;
  fundedSat: number;
  spentSat: number;
  txCount: number;
  /** 1.2.x.x 形式的掩码 IP，空串表示未记录 */
  ipMasked: string;
  /** ISO 时间 */
  queriedAt: string;
}

export interface AdminQueryRecordPage {
  items: AdminQueryRecord[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminTopAddress {
  address: string;
  queryCount: number;
}

export interface AdminTrendPoint {
  /** YYYY-MM-DD，按 Asia/Shanghai 归日 */
  date: string;
  queryCount: number;
}

export interface AdminStats {
  totalQueries: number;
  uniqueAddresses: number;
  topAddresses: AdminTopAddress[];
  recentRecords: AdminQueryRecord[];
  trend: AdminTrendPoint[];
  rangeDays: number;
}

export const UPSTREAM_SOURCE_IDS = [
  'btc-primary',
  'btc-backup',
  'eth',
  'bsc',
  'tron',
  'sol',
  'gram',
  'tron-token',
  'sol-token',
  'gram-token',
] as const;

export type UpstreamSourceId = (typeof UPSTREAM_SOURCE_IDS)[number];

export const isUpstreamSourceId = (value: string): value is UpstreamSourceId =>
  (UPSTREAM_SOURCE_IDS as readonly string[]).includes(value);

export const UPSTREAM_CIRCUIT_STATES = ['closed', 'open', 'half-open'] as const;

export type UpstreamCircuitState =
  (typeof UPSTREAM_CIRCUIT_STATES)[number];

export const UPSTREAM_CIRCUIT_LABELS: Record<UpstreamCircuitState, string> = {
  closed: '正常',
  open: '熔断中',
  'half-open': '探测中',
};

/** 单个上游源的近 1 小时健康快照 */
export interface UpstreamHealthItem {
  sourceId: UpstreamSourceId;
  sourceName: string;
  chainName: string;
  baseUrl: string;
  /** 近 1 小时样本数（每次对外请求算一次，重试不重复计） */
  sampleCount: number;
  successCount: number;
  /** 0-1，无样本时为 null */
  successRate: number | null;
  /** 近 1 小时平均耗时（毫秒），无样本时为 null */
  avgLatencyMs: number | null;
  circuitState: UpstreamCircuitState;
  /** 熔断剩余秒数，未熔断为 0 */
  openRemainingSeconds: number;
  consecutiveFailures: number;
  lastErrorText: string | null;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  /** 是否被本地故障注入标记为不可用（仅非生产环境可用） */
  faultInjected: boolean;
}

export interface UpstreamHealthSnapshot {
  windowMinutes: number;
  generatedAt: string;
  items: UpstreamHealthItem[];
  faultInjectEnabled: boolean;
}

export const MONITOR_ALERT_KINDS = ['triggered', 'recovered'] as const;

export type MonitorAlertKind = (typeof MONITOR_ALERT_KINDS)[number];

/** 单条告警条件：成功率、P95 耗时、熔断 */
export const MONITOR_ALERT_REASONS = [
  'success_rate',
  'p95_latency',
  'circuit_open',
] as const;

export type MonitorAlertReason = (typeof MONITOR_ALERT_REASONS)[number];

export const MONITOR_ALERT_REASON_LABELS: Record<
  MonitorAlertReason,
  string
> = {
  success_rate: '成功率过低',
  p95_latency: 'P95 耗时过高',
  circuit_open: '熔断已打开',
};

/** 告警窗口内单源指标（进程内内存统计，不落库） */
export interface MonitorSourceMetric {
  sourceId: UpstreamSourceId;
  sourceName: string;
  chainName: string;
  /** 窗口内样本数（一次对外请求算一次，重试不重复计） */
  sampleCount: number;
  successCount: number;
  /** 0-1，无样本为 null */
  successRate: number | null;
  /** 窗口内第 95 百分位耗时（毫秒），无样本为 null */
  p95LatencyMs: number | null;
  /** 窗口内上游返回 429 的次数（每次尝试计一次） */
  upstream429Count: number;
  /**
   * 窗口内本站限流触发的 429 次数。限流发生在选源之前，按链计数，
   * 只挂在该链的主源上（BTC 备源为 null），避免同一笔被两个源重复计。
   */
  site429Count: number | null;
  circuitState: UpstreamCircuitState;
  /** 熔断累计打开次数（含半开探测失败重开） */
  circuitOpenCount: number;
  consecutiveFailures: number;
  lastErrorText: string | null;
  /** 当前是否处于告警态 */
  alerting: boolean;
  /** 当前命中的告警条件 */
  alertReasons: MonitorAlertReason[];
}

export interface MonitorThresholds {
  windowMinutes: number;
  minSamples: number;
  successRateMin: number;
  p95LatencyMaxMs: number;
}

export interface MonitorChannelStatus {
  /** 通道是否配齐必要参数 */
  configured: boolean;
  /** 最近一次投递结果，未投递过为 null */
  lastDelivery: {
    at: string;
    ok: boolean;
    detail: string;
  } | null;
}

export interface MonitorMetricsSnapshot {
  generatedAt: string;
  thresholds: MonitorThresholds;
  channels: {
    wechat: MonitorChannelStatus;
    smtp: MonitorChannelStatus;
  };
  sources: MonitorSourceMetric[];
  /** 本站限流 429 汇总（按链） */
  siteRateLimit: {
    total: number;
    byChain: Record<string, number>;
  };
  /** 后台登录失败锁定次数（进程内累计，来源：admin_login_attempt） */
  loginLockout: {
    count: number;
    source: string;
  };
  /** 最近一批告警事件（进程内环形缓冲，最多 20 条） */
  recentAlerts: MonitorAlertEvent[];
}

export interface MonitorAlertEvent {
  kind: MonitorAlertKind;
  sourceId: UpstreamSourceId;
  sourceName: string;
  reasons: MonitorAlertReason[];
  summary: string;
  at: string;
  /** 投递结果摘要：wechat:ok / smtp:skipped 等 */
  delivery: string;
}

/** 账单数据时效：上游失败回退缓存时提示用户数据有多旧 */
export interface ViewFreshness {
  /** 本次是否用了过期缓存兜底 */
  stale: boolean;
  /** 缓存写入距今的秒数，fresh 时为 0 */
  cacheAgeSeconds: number;
  /** 给用户看的一句话，fresh 时为空字符串 */
  staleText: string;
}

export interface AdminQueryRecordFilter {
  address?: string;
  /** YYYY-MM-DD，按 Asia/Shanghai 的起始日 */
  from?: string;
  /** YYYY-MM-DD，按 Asia/Shanghai 的结束日，含当天 */
  to?: string;
  /** 仅看成功或失败记录，不传表示全部 */
  success?: boolean;
}

export const ADMIN_AUDIT_ACTIONS = [
  'login_success',
  'login_failed',
  'export',
  'config_change',
  'session_revoke',
  'api_key_create',
  'api_key_revoke',
  'share_revoke',
  'alert_triggered',
  'alert_recovered',
] as const;

export type AdminAuditAction = (typeof ADMIN_AUDIT_ACTIONS)[number];

export const ADMIN_AUDIT_ACTION_LABELS: Record<AdminAuditAction, string> = {
  login_success: '登录成功',
  login_failed: '登录失败',
  export: '导出记录',
  config_change: '配置修改',
  session_revoke: '强制下线',
  api_key_create: '签发 API key',
  api_key_revoke: '吊销 API key',
  share_revoke: '撤销分享链接',
  alert_triggered: '监控告警触发',
  alert_recovered: '监控告警恢复',
};

export const isAdminAuditAction = (
  value: string,
): value is AdminAuditAction =>
  (ADMIN_AUDIT_ACTIONS as readonly string[]).includes(value);

export interface AdminAuditEntry {
  id: string;
  action: AdminAuditAction;
  actionLabel: string;
  /** 触发动作的账号，登录失败时为尝试的账号，可能为空 */
  actor: string;
  /** 1.2.x.x 形式的掩码 IP */
  ipMasked: string;
  summary: string;
  /** ISO 时间 */
  createdAt: string;
}

export interface AdminAuditPage {
  items: AdminAuditEntry[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminAuditFilter {
  action?: AdminAuditAction;
  actor?: string;
  /** YYYY-MM-DD，按 Asia/Shanghai 的起始日 */
  from?: string;
  /** YYYY-MM-DD，按 Asia/Shanghai 的结束日，含当天 */
  to?: string;
}

export type ChainAvailabilityState = 'open' | 'maintenance';

export const CHAIN_AVAILABILITY_STATES = [
  'open',
  'maintenance',
] as const;

export const CHAIN_AVAILABILITY_LABELS: Record<
  ChainAvailabilityState,
  string
> = {
  open: '开放',
  maintenance: '维护中',
};

export interface AdminChainAvailability {
  btc: 'open' | 'maintenance';
  eth: 'open' | 'maintenance';
  tron: 'open' | 'maintenance';
  sol: 'open' | 'maintenance';
  gram: 'open' | 'maintenance';
  bsc: 'open' | 'maintenance';
}

export interface AdminVerdictThresholds {
  /** 可见交易笔数不超过该值视为全新地址 */
  freshMaxTxCount: number;
  /** 最近一笔超过该天数视为长期沉默 */
  longIdleDays: number;
  /** 最大单笔转入占总收入达到该占比视为集中转入 */
  concentrationRatio: number;
  /** 未确认笔数占总笔数达到该占比时的提示阈值 */
  unconfirmedRatio: number;
}

export interface AdminCopyConfig {
  disclaimer: string;
  conclusionScopeLine: string;
  scopeNote: string;
  unknownHeadline: string;
  failureReasonUnavailable: string;
}

export const ADMIN_CONFIG_KEYS = [
  'chains.availability',
  'verdict.thresholds',
  'copy.factual',
] as const;

export type AdminConfigKey = (typeof ADMIN_CONFIG_KEYS)[number];

export const isAdminConfigKey = (value: string): value is AdminConfigKey =>
  (ADMIN_CONFIG_KEYS as readonly string[]).includes(value);

export interface AdminConfigSnapshot {
  chains: AdminChainAvailability;
  thresholds: AdminVerdictThresholds;
  copy: AdminCopyConfig;
  /** ISO 时间，最近一次配置修改时间 */
  updatedAt: string | null;
  updatedBy: string;
}

export interface AdminConfigUpdateRequest {
  value: AdminChainAvailability | AdminVerdictThresholds | AdminCopyConfig;
}

export interface AdminSessionSummary {
  id: string;
  username: string;
  /** 1.2.x.x 形式的掩码 IP */
  ipMasked: string;
  /** ISO 时间 */
  createdAt: string;
  /** ISO 时间 */
  lastSeenAt: string;
  isCurrent: boolean;
}

export interface AdminSessionList {
  items: AdminSessionSummary[];
}

/* v1 展示模型：服务端算完业务规则，前端只渲染 */

/** 代币流水分类：转入 / 转出 / 授权 approve / 失败 */
export const TOKEN_TX_KINDS = ['in', 'out', 'approve', 'failed'] as const;
export type TokenTxKind = (typeof TOKEN_TX_KINDS)[number];
export const isTokenTxKind = (v: string): v is TokenTxKind =>
  (TOKEN_TX_KINDS as readonly string[]).includes(v);

/**
 * 代币数据取数状态：
 * - ok：取到了代币记录
 * - empty：该地址确认没有代币（上游返回空）
 * - unavailable：代币数据源本次没取到，不能当作 0
 */
export type TokenFlowState = 'ok' | 'empty' | 'unavailable';

/** 单个代币持仓 */
export interface TokenAsset {
  /** 代币合约地址；TRC-20 / SPL 为合约或 mint 地址 */
  contractAddress: string;
  name: string;
  symbol: string;
  decimals: number;
  /** 最小单位原值字符串，大整数 */
  balanceAtomic: string;
  /** 已按 decimals 格式化的展示余额 */
  display: string;
  /** 参考美元估值；价格不可用为 null */
  usd: number | null;
  /** 参考人民币估值；价格不可用为 null */
  cny: number | null;
  /** 估值不可用时的一句说明；有估值为 null */
  fiatNote: string | null;
}

/** 一笔代币流水 */
export interface TokenTx {
  hash: string;
  kind: TokenTxKind;
  contractAddress: string;
  tokenName: string;
  tokenSymbol: string;
  decimals: number;
  /** 转账最小单位原值；approve 为授权额度；失败为链上声明值 */
  amountAtomic: string;
  amountDisplay: string;
  /** 对手方地址；approve 为被授权方；取不到为 null */
  counterparty: string | null;
  from: string | null;
  to: string | null;
  blockTime: number;
  blockHeight: number;
  isError: boolean;
  /** 失败原因（接链上重放三行）；非失败为 null */
  failure: ViewFailure | null;
}

/** 账单里的代币资产与流水；主币数字不进这里 */
export interface TokenFlow {
  state: TokenFlowState;
  /** 空态 / 不可用时给前端的一句话 */
  emptyText: string;
  /** 持仓，按参考估值从高到低；估值都为空时按余额排序 */
  assets: TokenAsset[];
  transactions: TokenTx[];
}

export type BillViewChain = 'btc' | 'eth' | 'bsc' | 'tron' | 'sol' | 'gram';

export type ViewTone =
  | 'income'
  | 'expense'
  | 'self'
  | 'neutral'
  | 'pending'
  | 'primary';

export interface ViewBadge {
  label: string;
  tone: ViewTone;
}

export interface ViewAmount {
  /** 最小单位原值，可能为负 */
  raw: string;
  /** 绝对值展示，如 0.00120000 */
  display: string;
  /** 带符号展示，如 +0.0012 / -0.0031 */
  signedDisplay: string;
  symbol: string;
  tone: ViewTone;
}

export interface ViewMetricCard {
  icon: 'wallet' | 'in' | 'out' | 'activity';
  label: string;
  value: string;
  hint: string;
  extra: string | null;
  tone: ViewTone;
}

export interface ViewField {
  label: string;
  value: string;
  hint: string | null;
  tone: ViewTone;
}

export interface ViewAddressLine {
  address: string;
  label: string;
  amount: string;
  isSelf: boolean;
}

export interface ViewAddressGroup {
  title: string;
  emptyText: string;
  rows: ViewAddressLine[];
}

export interface ViewFailure {
  /** 失败原因来源：链上重放 / 取不到 / 方法名推测 */
  source: FailureSource;
  /** 失败类别（余额不足 / 授权不足 / 滑点 / 过期 / 零地址受限 / out-of-gas / unknown） */
  category: string | null;
  title: string;
  /** 发生了什么（人话） */
  reason: string;
  /** 为什么会这样 */
  why: string;
  action: string;
  evidence: string[];
}

export interface ViewTx {
  key: string;
  hash: string;
  direction: BtcDirection | null;
  directionBadge: ViewBadge;
  badges: ViewBadge[];
  amount: ViewAmount;
  amountLabel: string;
  summary: string;
  status: ViewBadge;
  timeText: string;
  confirmationText: string;
  confirmations: number;
  fee: ViewAmount;
  feeLabel: string;
  feeOwnerText: string;
  feeDetailText: string | null;
  blockHeightText: string;
  net: ViewAmount;
  fields: ViewField[];
  notes: string[];
  from: string | null;
  to: string | null;
  toFallback: string | null;
  addressGroups: ViewAddressGroup[];
  failure: ViewFailure | null;
  contractLabel: string | null;
  contractAddress: string | null;
  isPending: boolean;
  pendingHint: string | null;
  explorerUrl: string | null;
}

export interface ViewMonthColumn {
  key: string;
  label: string;
  align: 'left' | 'right' | 'center';
}

export interface ViewMonthCell {
  display: string;
  note: string | null;
  tone: ViewTone;
}

export interface ViewMonthRow {
  key: string;
  month: string;
  label: string;
  cells: Record<string, ViewMonthCell>;
}

export interface ViewMonthly {
  title: string;
  subtitle: string;
  summaryText: string;
  emptyText: string;
  note: string;
  columns: ViewMonthColumn[];
  rows: ViewMonthRow[];
  total: ViewMonthRow | null;
}

export interface ViewConclusion {
  verdict: VerdictKind;
  kindLabel: string;
  headline: string;
  reasons: string[];
  dataCompleteness: string;
  isUnknown: boolean;
  disclaimer: string;
  scopeLine: string;
}

export interface ViewDocumentRow {
  primary: string;
  secondary: string[];
}

export interface ViewDocumentSection {
  title: string;
  emptyText: string;
  rows: ViewDocumentRow[];
}

export interface ViewDocument {
  title: string;
  metaLines: string[];
  sections: ViewDocumentSection[];
  footer: string;
  text: string;
  csvFileName: string;
  csvContent: string;
}

export interface ChainBillView {
  schemaVersion: 1;
  chain: BillViewChain;
  chainName: string;
  symbol: string;
  decimals: number;
  address: string;
  addressTypeLabel: string | null;
  generatedAt: string;
  generatedAtText: string;
  freshness: ViewFreshness;
  source: string;
  sourceName: string;
  sourceUrl: string;
  conclusionLayout: 'balance' | 'stats';
  conclusion: ViewConclusion;
  balanceLabel: string;
  balance: ViewAmount;
  balanceNote: string;
  fiatText: string | null;
  fiatNote: string | null;
  metrics: ViewMetricCard[];
  latest: ViewTx | null;
  latestEmptyText: string;
  pendingCount: number;
  pendingNotice: string | null;
  monthly: ViewMonthly;
  /** 代币资产与流水；主币到账 / 扣款 / 余额不含代币 */
  tokens: TokenFlow;
  txs: ViewTx[];
  pendingTxs: ViewTx[];
  txTitle: string;
  txSubtitle: string;
  pendingTitle: string;
  pendingSubtitle: string;
  emptyTitle: string;
  emptyText: string;
  limitsTitle: string;
  limits: string[];
  scopeNote: string;
  document: ViewDocument;
  truncated: boolean;
  hasAnyTx: boolean;
  /** 账单指纹：事实字段规范化后的 SHA-256（64 位小写 hex），不含生成时间与行情 */
  fingerprint: string;
  /** 指纹前 16 位，供页面与 PDF 明文展示 */
  fingerprintShort: string;
}

/** 指纹校验结果：expected 为传入的指纹，fingerprint 为服务端按同一口径复算的结果 */
export interface BillFingerprintCheck {
  chain: BillViewChain;
  address: string;
  expected: string;
  fingerprint: string;
  fingerprintShort: string;
  match: boolean;
}

export const BILL_SHARE_EXPIRY_HOURS = [24, 168, 720] as const;
export type BillShareExpiryHours = (typeof BILL_SHARE_EXPIRY_HOURS)[number];
export const BILL_SHARE_EXPIRY_LABELS: Record<BillShareExpiryHours, string> = {
  24: '24 小时',
  168: '7 天',
  720: '30 天',
};
export const BILL_SHARE_MAX_VIEWS_DEFAULT = 100;
export const BILL_SHARE_MAX_VIEWS_MIN = 1;
export const BILL_SHARE_MAX_VIEWS_LIMIT = 1000;

export interface CreateBillShareRequest {
  chain: string;
  address: string;
  /** 有效期档位（小时），只能是 24 / 168 / 720 */
  expiresInHours: number;
  /** 可访问次数上限，默认 100 */
  maxViews?: number;
}

export interface CreateBillShareResult {
  token: string;
  /** 前端用 resolveAppUrl 换成的站内路径，如 /share/<token> */
  sharePath: string;
  expiresAt: string;
  expiresAtText: string;
  maxViews: number;
}

export interface BillShareMeta {
  expiresAt: string;
  expiresAtText: string;
  maxViews: number;
  viewCount: number;
  remainingViews: number;
}

export interface BillShareView {
  view: ChainBillView;
  share: BillShareMeta;
}

export const BILL_SHARE_STATUSES = [
  'active',
  'expired',
  'exhausted',
  'revoked',
] as const;

export type BillShareStatus = (typeof BILL_SHARE_STATUSES)[number];

export const BILL_SHARE_STATUS_LABELS: Record<BillShareStatus, string> = {
  active: '生效中',
  expired: '已过期',
  exhausted: '已用完',
  revoked: '已撤销',
};

/** 后台分享链接概要：只带 token 哈希前 8 位脱敏标识，不落明文 token */
export interface AdminBillShareSummary {
  id: string;
  /** token 哈希前 8 位，仅用于区分记录，无法还原分享链接 */
  code: string;
  chain: ChainKey;
  chainLabel: string;
  addressShort: string;
  expiresAt: string;
  expiresAtText: string;
  maxViews: number;
  viewCount: number;
  remainingViews: number;
  status: BillShareStatus;
  createdAt: string;
}

export interface AdminBillShareList {
  items: AdminBillShareSummary[];
  total: number;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    httpStatus: number;
    details?: unknown;
    fieldErrors?: Record<string, string[]>;
  };
}

