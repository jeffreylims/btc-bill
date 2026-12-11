import { SetMetadata } from '@nestjs/common';

export const ALLOW_PENDING_PASSWORD_KEY = 'admin:allow-pending-password';

/** 标记「初始口令未修改也能访问」的接口：会话、退出、改密本身 */
export const AllowPendingPassword = () =>
  SetMetadata(ALLOW_PENDING_PASSWORD_KEY, true);
