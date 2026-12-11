import type {
  ChainConfig,
  EvmChainKey,
  UpstreamSourceId,
} from '@shared/api.interface';

/** 复用同一套 EVM 口径（余额 / 交易 / gas / 月度）的链画像 */
export interface EvmChainProfile {
  chain: EvmChainKey;
  /** 错误文案里的链名，如「以太坊」「币安链」 */
  displayName: string;
  sourceId: UpstreamSourceId;
  config: ChainConfig;
  /** 固定附加查询参数，如 Etherscan v2 的 chainid=56 */
  fixedParams: Record<string, string | number>;
  /** API key 环境变量名；未配置时不拼 key 参数 */
  apiKeyEnv?: string;
  /** API key 参数名，Etherscan 兼容口径为 apikey */
  apiKeyParam?: string;
  /** 未配置 API key 时直接按不可用处理，不发请求 */
  requireApiKey?: boolean;
  /** 是否把上游返回的原始错误文案透给用户；关闭后统一用人话兜底 */
  exposeUpstreamDetail?: boolean;
}
