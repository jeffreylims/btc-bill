import { ETH_CHAIN_CONFIG } from '@server/modules/chain/chain.config';
import type { EvmChainProfile } from '@server/modules/evm/evm.types';

export const ETH_EVM_PROFILE: EvmChainProfile = {
  chain: 'eth',
  displayName: '以太坊',
  sourceId: 'eth',
  config: ETH_CHAIN_CONFIG,
  fixedParams: {},
  exposeUpstreamDetail: true,
};
