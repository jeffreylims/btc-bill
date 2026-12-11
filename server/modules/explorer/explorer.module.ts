import { Module } from '@nestjs/common';

import { ExplorerClient } from './explorer.client';
import { ExplorerController } from './explorer.controller';
import { ExplorerRateLimitGuard } from './explorer-rate-limit.guard';
import { ExplorerService } from './explorer.service';

@Module({
  controllers: [ExplorerController],
  providers: [ExplorerClient, ExplorerService, ExplorerRateLimitGuard],
  exports: [ExplorerService],
})
export class ExplorerModule {}
