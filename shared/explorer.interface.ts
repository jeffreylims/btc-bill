/**
 * BTC 区块浏览器对外展示模型（/api/v1/explorer/*）。
 * 全部字段由后端组装，前端只做格式化，不重新计算业务口径。
 */

export type ExplorerSearchType = 'block' | 'tx' | 'address';

export interface ExplorerSearchResult {
  /** 用户原始输入（去掉首尾空格） */
  query: string;
  type: ExplorerSearchType;
  /** 规范化后的命中值：区块高度 / txid / 小写地址 */
  value: string;
  /** 站内跳转路径，如 /explorer/tx/<txid> */
  path: string;
  /** 展示给用户的一句说明 */
  label: string;
}

export interface ExplorerBlockSummary {
  hash: string;
  height: number;
  /** ISO 时间；上游缺字段时为 null */
  time: string | null;
  txCount: number;
  size: number;
  weight: number | null;
}

export interface ExplorerScriptIo {
  /** 脚本对应地址；OP_RETURN 等无地址输出为 null */
  address: string | null;
  valueSat: number;
  /** Esplora 原始脚本类型，如 p2pkh / v0_p2wpkh / v1_p2tr */
  scriptType: string;
  /** 中文脚本类型说明 */
  scriptTypeLabel: string;
  /** 输入侧：来源交易与输出序号；输出侧为 null */
  prevTxid: string | null;
  prevVout: number | null;
  isCoinbase: boolean;
}

export type ExplorerTxType = 'mining' | 'self-transfer' | 'transfer';

export interface ExplorerTx {
  txid: string;
  confirmed: boolean;
  confirmations: number;
  blockHeight: number | null;
  blockTime: string | null;
  feeSat: number;
  size: number;
  weight: number;
  /** ceil(weight / 4) */
  vsize: number;
  /** sat/vB，保留两位小数 */
  feeRate: number;
  /** 任一输入 sequence < 0xfffffffe 即视为发出 RBF 信号 */
  rbf: boolean;
  inputCount: number;
  outputCount: number;
  /** 输入金额合计；coinbase 或缺少 prevout 时为 null */
  totalInputSat: number | null;
  totalOutputSat: number;
  /** 输入与输出涉及的地址（去重、保持首次出现顺序） */
  addresses: string[];
  /** 交易意图分类：挖矿奖励 / 自转找零 / 普通转账 */
  txType: ExplorerTxType;
  /** 给小白看的一句话意图说明 */
  humanReadable: string;
  inputs: ExplorerScriptIo[];
  outputs: ExplorerScriptIo[];
}

export interface ExplorerBlock extends ExplorerBlockSummary {
  version: number | null;
  merkleRoot: string | null;
  previousBlockHash: string | null;
  nextBlockHash: string | null;
  difficulty: number | null;
  nonce: number | null;
  /** 区块内当前页交易 */
  txs: ExplorerTx[];
  /** 区块交易是否因展示上限被截断 */
  txsTruncated: boolean;
  /** 下一页交易游标（不透明，内部承载起始位置）；没有更多时为 null */
  txsNextCursor: string | null;
  /** 是否还有下一页交易 */
  txsHasMore: boolean;
}

export interface ExplorerBlockList {
  blocks: ExplorerBlockSummary[];
  /** 继续往前翻的游标（下一批的起始高度）；到底为 null */
  nextCursor: string | null;
}

export interface ExplorerAddressSummary {
  address: string;
  balanceSat: number;
  totalReceivedSat: number;
  totalSentSat: number;
  txCount: number;
  mempoolTxCount: number;
  /** 最近可见交易（mempool 在前，最多 10 笔） */
  recentTxs: ExplorerTx[];
  /** 固定说明：数据来自公开 Esplora，非完整历史索引 */
  disclaimer: string;
  /** 本次数据的上游来源名称 */
  source: string;
}

export interface ExplorerAddressTxs {
  address: string;
  items: ExplorerTx[];
  /** 下一页游标（已确认交易的 last_seen_txid）；没有更多时为 null */
  nextCursor: string | null;
  hasMore: boolean;
  disclaimer: string;
  source: string;
}

export interface ExplorerFeeSummary {
  source: string;
  mempoolTxCount: number;
  mempoolVsize: number;
  fastestSatPerVb: number | null;
  halfHourSatPerVb: number | null;
  hourSatPerVb: number | null;
  minimumSatPerVb: number | null;
  /** true 表示费率由 mempool 分布估算，不是节点推荐值 */
  estimated: boolean;
  updatedAt: string;
  note: string;
}
