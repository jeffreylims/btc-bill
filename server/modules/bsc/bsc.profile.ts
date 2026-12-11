import { BSC_CHAIN_CONFIG } from '@server/modules/chain/chain.config';
import type { EvmChainProfile } from '@server/modules/evm/evm.types';

/** Etherscan 兼容接口的链 id：BSC 主网 56 */
export const BSC_CHAIN_ID = 56;
/** BSC 上游基址环境变量名 */
export const BSC_BASE_URL_ENV = 'BSC_BASE_URL';
/** BSC 上游 API key 环境变量名；key 不落库、不进日志与审计 */
export const BSC_API_KEY_ENV = 'BSC_API_KEY';
/** API key 参数名，Etherscan 兼容口径为 apikey */
export const BSC_API_KEY_PARAM = 'apikey';

export const BSC_EVM_PROFILE: EvmChainProfile = {
  chain: 'bsc',
  displayName: '币安链',
  sourceId: 'bsc',
  config: BSC_CHAIN_CONFIG,
  fixedParams: { chainid: BSC_CHAIN_ID },
  apiKeyEnv: BSC_API_KEY_ENV,
  apiKeyParam: BSC_API_KEY_PARAM,
  requireApiKey: true,
  exposeUpstreamDetail: false,
};
