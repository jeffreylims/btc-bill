import { Injectable } from '@nestjs/common';

import type { ChainConfig, ChainKey } from '@shared/api.interface';
import { BSC_CHAIN_CONFIG } from '@server/modules/chain/chain.config';

import { UnavailableChainAdapter } from './unavailable-chain.adapter';

@Injectable()
export class BscChainAdapter extends UnavailableChainAdapter {
  readonly key: ChainKey = 'bsc';
  readonly config: ChainConfig = BSC_CHAIN_CONFIG;
}
