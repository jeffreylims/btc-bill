import { Controller, Get } from '@nestjs/common';

import type { ChainConfigList } from '@shared/api.interface';

import { ChainRegistryService } from './chain.registry';

@Controller('api/chain')
export class ChainController {
  constructor(private readonly chainRegistry: ChainRegistryService) {}

  @Get('config')
  getChainConfig(): Promise<ChainConfigList> {
    return this.chainRegistry
      .getConfigs()
      .then((chains: ChainConfigList['chains']) => ({ chains }));
  }
}
