// 前端请求出口：统一使用本地 axios 实例（同源相对路径）。
// 需要按模块拆分时在此追加 export，例如：
// export * as admin from './admin';
export * as admin from './admin';
export * as chain from './btc';

export { http } from '@client/src/utils/http';
export { logger } from '@client/src/utils/logger';
