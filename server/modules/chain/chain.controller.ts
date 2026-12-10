import { Controller, Get } from '@nestjs/common';

import type { ChainConfigList } from '@shared/api.interface';

import { ChainRegistryService } from './chain.registry';

@Controller('api/chain')
export class ChainController {
  constructor(private readonly chainRegistry: ChainRegistryService) {}

  @Get('config')
  getChainConfig(): ChainConfigList {
    return { chains: this.chainRegistry.getConfigs() };
  }
}
