import path from 'node:path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';

const ROOT_DIR = __dirname;
const CLIENT_DIR = path.resolve(ROOT_DIR, 'client');

// 平台预览把页面挂在 /app/<appId>/ 下（网关剥离前缀后转发到本 dev server），
// 自建部署挂在站点根；两种形态都由 base 统一。
const BASE =
  (process.env.VITE_BASE_PATH || process.env.CLIENT_BASE_PATH || '/').trim() ||
  '/';

const SERVER_TARGET = `http://localhost:${process.env.SERVER_PORT || '3000'}`;

/**
 * 平台预览打开的是 /app/<appId>（无尾斜杠），vite 在设置 base 后会直接回 404，
 * dev 下把它跳到带斜杠的 base 上。
 */
const baseRedirectPlugin = (): Plugin => ({
  name: 'app-base-redirect',
  configureServer(server) {
    const baseWithoutSlash = BASE.replace(/\/$/u, '');
    if (!baseWithoutSlash) {
      return;
    }
    server.middlewares.use((req, res, next) => {
      const [pathname, query] = (req.url || '').split('?');
      if (pathname === baseWithoutSlash) {
        res.writeHead(302, { Location: `${BASE}${query ? `?${query}` : ''}` });
        res.end();
        return;
      }
      next();
    });
  },
});

/**
 * 唯一前端配置（dev 与 build 共用）：
 * - dev：vite 提供页面，/api、/openapi 反代给 Nest
 * - build：产物落 dist/client，由 server/main.selfhost.ts 同源托管
 */
export default defineConfig({
  root: CLIENT_DIR,
  base: BASE,
  plugins: [react(), tailwindcss(), baseRedirectPlugin()],
  publicDir: path.resolve(CLIENT_DIR, 'public'),
  resolve: {
    alias: {
      '@': path.resolve(CLIENT_DIR, 'src'),
      '@client': CLIENT_DIR,
      '@shared': path.resolve(ROOT_DIR, 'shared'),
      '@server': path.resolve(ROOT_DIR, 'server'),
    },
  },
  server: {
    host: true,
    allowedHosts: true,
    port: Number(process.env.CLIENT_DEV_PORT || '8080'),
    proxy: {
      // 带应用前缀的接口（/app/<appId>/api/...）剥掉前缀后转给 Nest
      '^/app/[^/]+/(?:api|openapi)': {
        target: SERVER_TARGET,
        changeOrigin: true,
        rewrite: (url: string): string => url.replace(/^\/app\/[^/]+/u, ''),
      },
      '/api': { target: SERVER_TARGET, changeOrigin: true },
      '/openapi': { target: SERVER_TARGET, changeOrigin: true },
    },
  },
  build: {
    outDir: path.resolve(ROOT_DIR, 'dist/client'),
    // dist 下同时有 server 产物，由构建脚本先清空 dist
    emptyOutDir: false,
    sourcemap: false,
  },
});
