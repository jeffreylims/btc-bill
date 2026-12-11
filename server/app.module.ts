import { Module } from '@nestjs/common';
import { PlatformModule } from '@lark-apaas/fullstack-nestjs-core';

import { APP_PROVIDERS, BUSINESS_MODULES } from './business.module';
import { ViewModule } from './modules/view/view.module';

/**
 * 平台预览入口（server/main.ts）的根模块：平台登录、静态资源与视图兜底都在这里。
 * 自建部署走 server/app.selfhost.module，不加载本文件，也就不依赖平台包。
 */
@Module({
  imports: [
    PlatformModule.forRoot(),
    ...BUSINESS_MODULES,
    // ⚠️ ViewModule 是兜底路由，必须最后注册
    ViewModule,
  ],
  providers: [...APP_PROVIDERS],
})
export class AppModule {}
