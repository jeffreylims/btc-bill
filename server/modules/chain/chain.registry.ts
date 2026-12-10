import { BadRequestException, Injectable } from '@nestjs/common';

import type { ChainConfig, ChainKey } from '@shared/api.interface';
import { isChainKey } from '@shared/api.interface';

import { BtcChainAdapter } from '@server/modules/btc/btc-chain.adapter';
import { EthChainAdapter } from '@server/modules/eth/eth-chain.adapter';
import { SolanaChainAdapter } from '@server/modules/solana/solana-chain.adapter';
import { TronChainAdapter } from '@server/modules/tron/tron-chain.adapter';

import { BscChainAdapter } from './adapters/bsc-chain.adapter';
import type { ChainAdapter } from './chain.interface';

@Injectable()
export class ChainRegistryService {
  private readonly adapters: ChainAdapter[];
  private readonly adaptersByKey = new Map<ChainKey, ChainAdapter>();

  constructor(
    btcChainAdapter: BtcChainAdapter,
    ethChainAdapter: EthChainAdapter,
    bscChainAdapter: BscChainAdapter,
    tronChainAdapter: TronChainAdapter,
    solanaChainAdapter: SolanaChainAdapter,
  ) {
    this.adapters = [
      btcChainAdapter,
      ethChainAdapter,
      bscChainAdapter,
      tronChainAdapter,
      solanaChainAdapter,
    ];
    for (const adapter of this.adapters) {
      this.adaptersByKey.set(adapter.key, adapter);
    }
  }

  getConfigs(): ChainConfig[] {
    return this.adapters.map((adapter: ChainAdapter) => adapter.config);
  }

  getAdapter(rawChain: string): ChainAdapter {
    if (!isChainKey(rawChain)) {
      throw new BadRequestException(`不支持的链：${rawChain}`);
    }
    const adapter = this.adaptersByKey.get(rawChain);
    if (!adapter) {
      throw new BadRequestException(`不支持的链：${rawChain}`);
    }
    return adapter;
  }
}
