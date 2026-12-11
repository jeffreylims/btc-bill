import axios from 'axios';

/**
 * 前后端同源：请求走 /api、/openapi。
 * 平台预览把整个应用挂在 /app/<appId>/ 下，接口也带同一前缀；自建部署挂在根路径。
 * 需要跨域联调时通过 VITE_API_BASE_URL 覆盖，线上默认留空。
 */
const resolveBaseURL = (): string => {
  const override = (import.meta.env.VITE_API_BASE_URL ?? '').trim();
  if (override) {
    return override;
  }
  const prefix = window.location.pathname.match(/^\/app\/([^/]+)(?:\/|$)/);
  return prefix ? `/app/${prefix[1]}/` : '/';
};

const baseURL = resolveBaseURL();

export const http = axios.create({
  baseURL,
  timeout: 60_000,
  withCredentials: true,
  headers: { Accept: 'application/json' },
});

const readCookie = (name: string): string => {
  const hit = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : '';
};

http.interceptors.request.use((config) => {
  const token = readCookie('suda-csrf-token');
  if (token) {
    config.headers.set('X-Suda-Csrf-Token', token);
  }
  return config;
});

export default http;
