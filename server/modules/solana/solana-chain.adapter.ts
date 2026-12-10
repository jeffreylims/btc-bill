import { Injectable } from '@nestjs/common';

import type {
  AccountAddressBill,
  ChainConfig,
  ChainKey,
} from '@shared/api.interface';
import { SOLANA_CHAIN_CONFIG } from '@server/modules/chain/chain.config';
import type {
  ChainAdapter,
  ChainQueryOptions,
} from '@server/modules/chain/chain.interface';

import { SolanaService } from './solana.service';

@Injectable()
export class SolanaChainAdapter implements ChainAdapter {
  readonly key: ChainKey = 'sol';
  readonly config: ChainConfig = SOLANA_CHAIN_CONFIG;

  constructor(private readonly solanaService: SolanaService) {}

  getAddressBill(
    rawAddress: string,
    options: ChainQueryOptions = {},
  ): Promise<AccountAddressBill> {
    return this.solanaService.getAddressBill(
      rawAddress,
      options.bypassCache === true,
    );
  }
}
