import { Injectable } from '@nestjs/common';

import type {
  AccountAddressBill,
  ChainConfig,
  ChainKey,
} from '@shared/api.interface';
import { TRON_CHAIN_CONFIG } from '@server/modules/chain/chain.config';
import type {
  ChainAdapter,
  ChainQueryOptions,
} from '@server/modules/chain/chain.interface';

import { TronService } from './tron.service';

@Injectable()
export class TronChainAdapter implements ChainAdapter {
  readonly key: ChainKey = 'tron';
  readonly config: ChainConfig = TRON_CHAIN_CONFIG;

  constructor(private readonly tronService: TronService) {}

  getAddressBill(
    rawAddress: string,
    options: ChainQueryOptions = {},
  ): Promise<AccountAddressBill> {
    return this.tronService.getAddressBill(
      rawAddress,
      options.bypassCache === true,
    );
  }
}
