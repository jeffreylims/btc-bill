import { Global, Module } from '@nestjs/common';

import { AdminModule } from '@server/modules/admin/admin.module';

import { ApiKeyAdminController } from './api-key-admin.controller';
import { ApiKeyGuard } from './api-key.guard';
import { ApiKeyService } from './api-key.service';

/** 全局注册：公开接口控制器所在模块可直接使用 ApiKeyGuard */
@Global()
@Module({
  imports: [AdminModule],
  controllers: [ApiKeyAdminController],
  providers: [ApiKeyService, ApiKeyGuard],
  exports: [ApiKeyService, ApiKeyGuard],
})
export class ApiKeyModule {}
