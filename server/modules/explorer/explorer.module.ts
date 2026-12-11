import { Module } from '@nestjs/common';

import { ExplorerClient } from './explorer.client';
import { ExplorerController } from './explorer.controller';
import { ExplorerService } from './explorer.service';

@Module({
  controllers: [ExplorerController],
  providers: [ExplorerClient, ExplorerService],
  exports: [ExplorerService],
})
export class ExplorerModule {}
