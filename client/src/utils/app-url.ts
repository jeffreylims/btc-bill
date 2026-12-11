/**
 * 站内路径 → 可直接分享的完整地址。
 * 平台预览挂在 /app/<appId>/ 下，自建部署可能挂在 VITE_BASE_PATH 子路径；
 * 统一按当前页面前缀解析，不手拼站点根地址。
 */
export function resolveShareUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const prefix =
    window.location.pathname.match(/^\/app\/[^/]+\//)?.[0] ??
    import.meta.env.BASE_URL ??
    '/';
  return `${window.location.origin}${prefix.replace(/\/+$/u, '')}${normalized}`;
}
