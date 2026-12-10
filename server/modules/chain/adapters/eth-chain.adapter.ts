import { Injectable } from '@nestjs/common';

import type { ChainConfig, ChainKey } from '@shared/api.interface';
import { ETH_CHAIN_CONFIG } from '@server/modules/chain/chain.config';

import { UnavailableChainAdapter } from './unavailable-chain.adapter';

@Injectable()
export class EthChainAdapter extends UnavailableChainAdapter {
  readonly key: ChainKey = 'eth';
  readonly config: ChainConfig = ETH_CHAIN_CONFIG;
}
