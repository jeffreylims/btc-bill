/**
 * 环境配置：dev 与 prod 的差异只在这里判定，业务代码不再直接读 NODE_ENV。
 * 所有取值来自环境变量（.env / compose / 宿主机），代码里只保留安全缺省值。
 */

const readText = (key: string, fallback = ''): string => {
  const value = process.env[key];
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
};

const readFloat = (key: string, fallback: number, min: number): number => {
  const parsed = Number.parseFloat(readText(key, ''));
  if (!Number.isFinite(parsed) || parsed < min) {
    return fallback;
  }
  return parsed;
};

const readInt = (key: string, fallback: number, min: number): number => {
  const parsed = Number.parseInt(readText(key, ''), 10);
  if (!Number.isFinite(parsed) || parsed < min) {
    return fallback;
  }
  return parsed;
};

const readBool = (key: string, fallback: boolean): boolean => {
  const raw = readText(key, '').toLowerCase();
  if (raw === '1' || raw === 'true' || raw === 'yes') {
    return true;
  }
  if (raw === '0' || raw === 'false' || raw === 'no') {
    return false;
  }
  return fallback;
};

export type AppEnvName = 'development' | 'test' | 'production';

const normalizeEnvName = (raw: string): AppEnvName => {
  if (raw === 'production') {
    return 'production';
  }
  if (raw === 'test') {
    return 'test';
  }
  return 'development';
};

export interface RateLimitConfig {
  enabled: boolean;
  ipPerMinute: number;
  addressPerHour: number;
}

export interface ExplorerConfig {
  /** 主 Esplora 节点（缺省 mempool.space） */
  primaryBaseUrl: string;
  /** 备用 Esplora 节点（缺省 blockstream.info），与主源相同则只用主源 */
  fallbackBaseUrl: string;
  /** 单次上游请求超时（毫秒） */
  timeoutMs: number;
  /** 同一 IP 每分钟最多调用浏览器接口次数 */
  rateLimitPerMinute: number;
}

const stripTrailingSlash = (value: string): string => value.replace(/\/+$/u, '');

/** 从完整地址或裸域名里取 host（小写、去端口），解析不出来返回空串 */
const hostOf = (value: string): string => {
  const raw = value.trim();
  if (!raw) {
    return '';
  }
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//iu.test(raw) ? raw : `https://${raw}`;
  try {
    const parsed = new URL(withScheme);
    return parsed.hostname.toLowerCase();
  } catch {
    return '';
  }
};

/** 本地/IP 场景没有真实子域，不能把 admin.localhost 这类推导值当隔离开关 */
const isPublicDomain = (host: string): boolean =>
  host !== 'localhost' &&
  host.includes('.') &&
  !/^\d{1,3}(\.\d{1,3}){3}$/u.test(host) &&
  !host.endsWith('.localhost');

export type SmtpTlsMode = 'none' | 'starttls' | 'implicit';

export interface SmtpChannelConfig {
  host: string;
  port: number;
  tls: SmtpTlsMode;
  user: string;
  password: string;
  from: string;
  to: string[];
}

export interface MonitoringConfig {
  /** 告警评估总开关 */
  enabled: boolean;
  /** 评估周期（秒） */
  evalIntervalSeconds: number;
  /** 指标统计窗口（分钟） */
  windowMinutes: number;
  /** 成功率 / P95 判定的最小样本数，低于它只看熔断 */
  minSamples: number;
  /** 成功率阈值，0-1；环境变量可写 0.9 或 90 */
  successRateMin: number;
  /** P95 耗时阈值（毫秒） */
  p95LatencyMaxMs: number;
  /** 企业微信群机器人 webhook，留空表示未配置 */
  wechatWebhookUrl: string;
  /** 邮件通道，参数不全时为 null */
  smtp: SmtpChannelConfig | null;
}

export interface EnvConfig {
  appEnv: AppEnvName;
  isProduction: boolean;
  logLevels: Array<'log' | 'error' | 'warn' | 'debug' | 'verbose'>;
  /** 调试端点（故障注入等）：production 下恒为关闭，dev 可用环境变量控制 */
  debugEndpointsEnabled: boolean;
  /** 可信代理层数：0=直连不信任，1=信任一层反代（nginx/网关/CDN） */
  trustProxy: number;
  /** 允许跨域访问 API 的来源白名单；同源部署时不需要放开 */
  corsOrigins: string[];
  rateLimit: RateLimitConfig;
  explorer: ExplorerConfig;
  siteBaseUrl: string;
  /** 主站 host（从 SITE_BASE_URL 解析），空串表示未配置 */
  mainHost: string;
  /** 后台独立子域 host（ADMIN_BASE_URL → ADMIN_HOST → admin.<主站 host>） */
  adminHost: string;
  /** 后台会话 Cookie 的 Domain；留空表示按浏览器当前 host 下发 */
  adminCookieDomain: string;
  /** 后台独立子域是否启用按 Host 分流 */
  hostIsolationEnabled: boolean;
  monitoring: MonitoringConfig;
}

const appEnv = normalizeEnvName(readText('NODE_ENV', 'development'));
const isProduction = appEnv === 'production';

/** 解析可信代理层数：0/false=不信任代理，整数=信任对应跳数，缺省 1（一层反代） */
const parseTrustProxy = (): number => {
  const raw = readText('TRUST_PROXY', '1').toLowerCase();
  if (raw === '0' || raw === 'false' || raw === 'no') {
    return 0;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 1;
};

/** 本地开发联调允许的来源（localhost / 127.0.0.1，后端 3000、前端 dev 8080） */
const DEV_CORS_ALLOW = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
];

/**
 * 跨域白名单：生产只放主站域名（含 www）与本地开发地址；
 * CORS_ORIGIN 逗号分隔可追加更多来源。同源静态托管时接口本就同源，不需要放开。
 */
const parseCorsOrigins = (): string[] => {
  const base = isProduction
    ? ['https://addressbill.com', 'https://www.addressbill.com', ...DEV_CORS_ALLOW]
    : DEV_CORS_ALLOW;
  const extra = readText('CORS_ORIGIN', '')
    .split(',')
    .map((item: string) => item.trim())
    .filter((item: string) => item !== '');
  return [...new Set([...base, ...extra])];
};

const siteBaseUrl = stripTrailingSlash(readText('SITE_BASE_URL', ''));
const mainHost = hostOf(siteBaseUrl);
const derivedAdminHost = isPublicDomain(mainHost) ? `admin.${mainHost}` : '';
const explicitAdminHost =
  hostOf(readText('ADMIN_BASE_URL', '')) || hostOf(readText('ADMIN_HOST', ''));
// 显式配了后台子域就按它；否则只在主站是公网域名时推导 admin.<主站>
const adminHost = explicitAdminHost || derivedAdminHost;
const adminCookieDomain =
  hostOf(readText('ADMIN_COOKIE_DOMAIN', '')) || adminHost;

const readSuccessRateMin = (): number => {
  const raw = readFloat('MONITOR_SUCCESS_RATE_MIN', 0.9, 0);
  // 允许写百分数（90）或小数（0.9）
  return raw > 1 ? Math.min(raw / 100, 1) : raw;
};

const readSmtpTlsMode = (): SmtpTlsMode => {
  const raw = readText('ALERT_SMTP_TLS', 'implicit').toLowerCase();
  if (raw === 'none' || raw === 'starttls') {
    return raw;
  }
  return 'implicit';
};

const buildSmtpConfig = (): SmtpChannelConfig | null => {
  const host = readText('ALERT_SMTP_HOST', '');
  const from = readText('ALERT_SMTP_FROM', '');
  const to = readText('ALERT_SMTP_TO', '')
    .split(',')
    .map((item: string) => item.trim())
    .filter((item: string) => item !== '');
  if (!host || !from || to.length === 0) {
    return null;
  }
  const tls = readSmtpTlsMode();
  return {
    host,
    port: readInt(
      'ALERT_SMTP_PORT',
      tls === 'implicit' ? 465 : 587,
      1,
    ),
    tls,
    user: readText('ALERT_SMTP_USER', ''),
    password: readText('ALERT_SMTP_PASSWORD', ''),
    from,
    to,
  };
};

export const env: EnvConfig = {
  appEnv,
  isProduction,
  // production 只保留 log / warn / error，调试日志（debug / verbose）不输出
  logLevels: isProduction
    ? ['log', 'warn', 'error']
    : ['log', 'warn', 'error', 'debug', 'verbose'],
  debugEndpointsEnabled: isProduction
    ? false
    : readBool('DEBUG_ENDPOINTS_ENABLED', true),
  trustProxy: parseTrustProxy(),
  corsOrigins: parseCorsOrigins(),
  rateLimit: {
    enabled: readBool('RATE_LIMIT_ENABLED', true),
    ipPerMinute: readInt('RATE_LIMIT_IP_PER_MINUTE', 30, 1),
    addressPerHour: readInt('RATE_LIMIT_ADDRESS_PER_HOUR', 20, 1),
  },
  explorer: {
    primaryBaseUrl: stripTrailingSlash(
      readText('BTC_ESPLORA_PRIMARY_URL', 'https://mempool.space/api'),
    ),
    fallbackBaseUrl: stripTrailingSlash(
      readText('BTC_ESPLORA_FALLBACK_URL', 'https://blockstream.info/api'),
    ),
    timeoutMs: readInt('EXPLORER_UPSTREAM_TIMEOUT_MS', 8_000, 1_000),
    rateLimitPerMinute: readInt('EXPLORER_RATE_LIMIT_PER_MINUTE', 120, 1),
  },
  siteBaseUrl,
  mainHost,
  adminHost,
  adminCookieDomain,
  // 只有真正配出后台 host 时才做分流：本地/预览没有子域，后台照旧同域可访问
  hostIsolationEnabled: adminHost !== '',
  monitoring: {
    enabled: readBool('MONITOR_ALERT_ENABLED', true),
    evalIntervalSeconds: readInt('MONITOR_EVAL_INTERVAL_SECONDS', 30, 10),
    windowMinutes: Math.min(
      readInt('MONITOR_WINDOW_MINUTES', 5, 1),
      60,
    ),
    minSamples: readInt('MONITOR_MIN_SAMPLES', 5, 1),
    successRateMin: readSuccessRateMin(),
    p95LatencyMaxMs: readInt('MONITOR_P95_LATENCY_MS', 3_000, 1),
    wechatWebhookUrl: readText('ALERT_WECHAT_WEBHOOK_URL', ''),
    smtp: buildSmtpConfig(),
  },
};
