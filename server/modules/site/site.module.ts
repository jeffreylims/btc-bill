import { Module } from '@nestjs/common';

import { SiteController } from './site.controller';

/** 站点级静态资源：robots.txt 与 sitemap.xml（由服务端生成，域名取 SITE_BASE_URL） */
@Module({
  controllers: [SiteController],
})
export class SiteModule {}
