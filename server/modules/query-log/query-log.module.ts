import { Module } from '@nestjs/common';

import { QueryLogService } from './query-log.service';

@Module({
  providers: [QueryLogService],
  exports: [QueryLogService],
})
export class QueryLogModule {}
