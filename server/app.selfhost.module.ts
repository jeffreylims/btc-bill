import { Module } from '@nestjs/common';

import { APP_PROVIDERS, BUSINESS_MODULES } from './business.module';

/**
 * 自建部署根模块：只装载业务模块与全局异常过滤器，
 * 不引入平台包与平台视图路由（静态托管与 SPA 兜底由 main.selfhost.ts 负责）。
 */
@Module({
  imports: [...BUSINESS_MODULES],
  providers: [...APP_PROVIDERS],
})
export class AppSelfHostModule {}
