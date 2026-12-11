import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';

import { UpstreamContextService } from './upstream-context.service';
import { UpstreamHealthService } from './upstream-health.service';
import { UPSTREAM_TIMEOUT_MS, UpstreamRequestService } from './upstream-request.service';

@Module({
  imports: [HttpModule.register({ timeout: UPSTREAM_TIMEOUT_MS })],
  providers: [
    UpstreamHealthService,
    UpstreamContextService,
    UpstreamRequestService,
  ],
  exports: [
    UpstreamHealthService,
    UpstreamContextService,
    UpstreamRequestService,
  ],
})
export class UpstreamModule {}
