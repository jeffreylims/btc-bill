import { Injectable } from '@nestjs/common';

import type {
  ChainConfig,
  ChainKey,
  EthAddressBill,
} from '@shared/api.interface';
import { ETH_CHAIN_CONFIG } from '@server/modules/chain/chain.config';
import type {
  ChainAdapter,
  ChainQueryOptions,
} from '@server/modules/chain/chain.interface';

import { EthService } from './eth.service';

@Injectable()
export class EthChainAdapter implements ChainAdapter {
  readonly key: ChainKey = 'eth';
  readonly config: ChainConfig = ETH_CHAIN_CONFIG;

  constructor(private readonly ethService: EthService) {}

  getAddressBill(
    rawAddress: string,
    options: ChainQueryOptions = {},
  ): Promise<EthAddressBill> {
    return this.ethService.getAddressBill(
      rawAddress,
      options.bypassCache === true,
    );
  }
}
