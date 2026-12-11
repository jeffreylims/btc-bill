import type { Request } from 'express';

export interface AdminSessionContext {
  sessionId: string;
  adminId: string;
  username: string;
  expiresAt: Date;
  mustChangePassword: boolean;
}

export type AdminRequest = Request & {
  adminSession?: AdminSessionContext;
};
