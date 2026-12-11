import { BadRequestException, Injectable } from '@nestjs/common';

import type {
  ChainAvailabilityState,
  ChainConfig,
  ChainKey,
} from '@shared/api.interface';
import { isChainKey } from '@shared/api.interface';
import { AppConfigService } from '@server/modules/app-config/app-config.service';

import { BtcChainAdapter } from '@server/modules/btc/btc-chain.adapter';
import { EthChainAdapter } from '@server/modules/eth/eth-chain.adapter';
import { GramChainAdapter } from '@server/modules/gram/gram-chain.adapter';
import { SolanaChainAdapter } from '@server/modules/solana/solana-chain.adapter';
import { TronChainAdapter } from '@server/modules/tron/tron-chain.adapter';

import { BscChainAdapter } from './adapters/bsc-chain.adapter';
import type { ChainAdapter } from './chain.interface';

export interface ResolvedChain {
  adapter: ChainAdapter;
  config: ChainConfig;
}

const MAINTENANCE_MESSAGE = '这条链正在维护中，请稍后再试。';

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
    gramChainAdapter: GramChainAdapter,
    private readonly configService: AppConfigService,
  ) {
    this.adapters = [
      btcChainAdapter,
      ethChainAdapter,
      bscChainAdapter,
      tronChainAdapter,
      solanaChainAdapter,
      gramChainAdapter,
    ];
    for (const adapter of this.adapters) {
      this.adaptersByKey.set(adapter.key, adapter);
    }
  }

  async getConfigs(): Promise<ChainConfig[]> {
    const availability = await this.configService.getChains();
    return this.adapters.map((adapter: ChainAdapter) =>
      this.withAvailability(adapter.config, availability[adapter.key]),
    );
  }

  async resolve(rawChain: string): Promise<ResolvedChain> {
    const adapter = this.getAdapter(rawChain);
    const availability = await this.configService.getChains();
    return {
      adapter,
      config: this.withAvailability(adapter.config, availability[adapter.key]),
    };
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

  private withAvailability(
    config: ChainConfig,
    state: ChainAvailabilityState,
  ): ChainConfig {
    if (state === 'open' || config.available === false) {
      return config;
    }
    return {
      ...config,
      available: false,
      unavailableMessage: MAINTENANCE_MESSAGE,
    };
  }
}
