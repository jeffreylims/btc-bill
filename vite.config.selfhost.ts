import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * 自建部署构建配置：不依赖平台 vite 预设，产物落到 dist/client，
 * 由 server/main.selfhost.ts 同源托管。
 */
export default defineConfig({
  root: path.resolve(__dirname, 'client'),
  base: (process.env.VITE_BASE_PATH ?? '/').trim() || '/',
  plugins: [react(), tailwindcss()],
  publicDir: path.resolve(__dirname, 'client/public'),
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'client/src'),
      '@client': path.resolve(__dirname, 'client'),
      '@shared': path.resolve(__dirname, 'shared'),
      '@server': path.resolve(__dirname, 'server'),
    },
  },
  build: {
    outDir: path.resolve(__dirname, 'dist/client'),
    // dist 下同时有 server 产物，交集由构建脚本先清空 dist
    emptyOutDir: false,
    sourcemap: false,
    rollupOptions: {
      input: {
        index: path.resolve(__dirname, 'client/index.selfhost.html'),
      },
    },
  },
});
