const ADMIN_TOKEN_KEY = 'btc-admin-token';

/**
 * 后台会话 token 只存在浏览器本地，用于 Authorization: Bearer。
 * 不写 Cookie，公开站页面也不读它；嵌入场景未登录时后台入口自然回登录页。
 */
export function readAdminToken(): string | null {
  try {
    const token = window.localStorage.getItem(ADMIN_TOKEN_KEY);
    return token && token.trim() ? token : null;
  } catch {
    return null;
  }
}

export function writeAdminToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(ADMIN_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(ADMIN_TOKEN_KEY);
    }
  } catch {
    // 隐私模式等无法写入本地存储时，token 只在当前内存请求链路里有效
  }
}
