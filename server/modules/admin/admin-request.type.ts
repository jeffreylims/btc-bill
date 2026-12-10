import type { Request } from 'express';

export interface AdminSessionContext {
  adminId: string;
  username: string;
  expiresAt: Date;
}

export type AdminRequest = Request & {
  adminSession?: AdminSessionContext;
};
