import { Injectable } from '@nestjs/common';

import type {
  AccountAddressBill,
  ChainConfig,
  ChainKey,
} from '@shared/api.interface';
import { GRAM_CHAIN_CONFIG } from '@server/modules/chain/chain.config';
import type {
  ChainAdapter,
  ChainQueryOptions,
} from '@server/modules/chain/chain.interface';

import { GramService } from './gram.service';

@Injectable()
export class GramChainAdapter implements ChainAdapter {
  readonly key: ChainKey = 'gram';
  readonly config: ChainConfig = GRAM_CHAIN_CONFIG;

  constructor(private readonly gramService: GramService) {}

  getAddressBill(
    rawAddress: string,
    options: ChainQueryOptions = {},
  ): Promise<AccountAddressBill> {
    return this.gramService.getAddressBill(
      rawAddress,
      options.bypassCache === true,
    );
  }
}
