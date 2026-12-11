import { Controller, Get, Header, Req } from '@nestjs/common';
import type { Request } from 'express';

import { env } from '@server/common/config/env';

/** 公开页面：账单页按地址动态生成，不逐条进 sitemap */
const PUBLIC_PATHS: Array<{ path: string; priority: string; freq: string }> = [
  { path: '/', priority: '1.0', freq: 'daily' },
  { path: '/privacy', priority: '0.3', freq: 'yearly' },
  { path: '/terms', priority: '0.3', freq: 'yearly' },
  { path: '/disclaimer', priority: '0.3', freq: 'yearly' },
];

const resolveBaseUrl = (request: Request): string => {
  if (env.siteBaseUrl) {
    return env.siteBaseUrl;
  }
  const forwardedProto = String(request.headers['x-forwarded-proto'] ?? '')
    .split(',')[0]
    ?.trim();
  const proto = forwardedProto || request.protocol || 'https';
  const host = request.headers.host ?? 'localhost';
  return `${proto}://${host}`;
};

@Controller()
export class SiteController {
  @Get('robots.txt')
  @Header('Content-Type', 'text/plain; charset=utf-8')
  @Header('Cache-Control', 'public, max-age=3600')
  getRobots(): string {
    const lines = [
      'User-agent: *',
      'Allow: /',
      'Allow: /bill/',
      'Disallow: /share/',
      'Disallow: /admin',
      'Disallow: /api/',
      'Disallow: /openapi/',
      '',
    ];
    if (env.siteBaseUrl) {
      lines.push(`Sitemap: ${env.siteBaseUrl}/sitemap.xml`, '');
    }
    return lines.join('\n');
  }

  @Get('sitemap.xml')
  @Header('Content-Type', 'application/xml; charset=utf-8')
  @Header('Cache-Control', 'public, max-age=3600')
  getSitemap(@Req() request: Request): string {
    const base = resolveBaseUrl(request);
    const entries = PUBLIC_PATHS.map(
      (item) =>
        `  <url><loc>${base}${item.path}</loc><changefreq>${item.freq}</changefreq><priority>${item.priority}</priority></url>`,
    );
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...entries,
      '</urlset>',
      '',
    ].join('\n');
  }
}
