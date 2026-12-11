type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'success';

const LEVEL_METHOD: Record<LogLevel, 'debug' | 'info' | 'warn' | 'error'> = {
  debug: 'debug',
  info: 'info',
  warn: 'warn',
  error: 'error',
  success: 'info',
};

const PREFIX = '[chain-bill]';

/**
 * 本地轻量日志：替代平台 @lark-apaas/client-toolkit/logger，
 * 只在浏览器控制台输出，不向外发送。
 */
function write(level: LogLevel, message: unknown, args: unknown[]): void {
  const target = console[LEVEL_METHOD[level]];
  target.call(console, `${PREFIX} ${String(message)}`, ...args);
}

export const logger = {
  debug(message: unknown, ...args: unknown[]): void {
    write('debug', message, args);
  },
  info(message: unknown, ...args: unknown[]): void {
    write('info', message, args);
  },
  warn(message: unknown, ...args: unknown[]): void {
    write('warn', message, args);
  },
  error(message: unknown, ...args: unknown[]): void {
    write('error', message, args);
  },
  success(message: unknown, ...args: unknown[]): void {
    write('success', message, args);
  },
  log(payload: {
    level: LogLevel;
    args: unknown[];
    meta?: Record<string, unknown>;
  }): void {
    write(payload.level, payload.args[0], payload.args.slice(1));
  },
};
