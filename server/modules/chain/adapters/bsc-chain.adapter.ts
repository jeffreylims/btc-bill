import { Injectable } from '@nestjs/common';

import type {
  ChainConfig,
  ChainKey,
  EthAddressBill,
} from '@shared/api.interface';
import { BSC_CHAIN_CONFIG } from '@server/modules/chain/chain.config';
import type {
  ChainAdapter,
  ChainQueryOptions,
} from '@server/modules/chain/chain.interface';
import { BscService } from '@server/modules/bsc/bsc.service';

@Injectable()
export class BscChainAdapter implements ChainAdapter {
  readonly key: ChainKey = 'bsc';
  readonly config: ChainConfig = BSC_CHAIN_CONFIG;

  constructor(private readonly bscService: BscService) {}

  getAddressBill(
    rawAddress: string,
    options: ChainQueryOptions = {},
  ): Promise<EthAddressBill> {
    return this.bscService.getAddressBill(
      rawAddress,
      options.bypassCache === true,
    );
  }
}
