import {
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PG_DATABASE } from '@lark-apaas/fullstack-nestjs-core';
import type { PostgresJsDatabase } from '@lark-apaas/fullstack-nestjs-core';
import { createHash, randomBytes } from 'crypto';
import { and, eq, gt, lt } from 'drizzle-orm';

import {
  btcAdminAccount,
  btcAdminSession,
} from '@server/database/schema';
import type { AdminSessionInfo } from '@shared/api.interface';

import type { AdminSessionContext } from './admin-request.type';
import { ADMIN_SESSION_TTL_MS } from './admin-cookie';
import { verifyPassword } from './password.util';

export interface AdminLoginResult {
  token: string;
  session: AdminSessionInfo;
}

@Injectable()
export class AdminAuthService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
  ) {}

  async login(
    usernameInput: string,
    password: string,
  ): Promise<AdminLoginResult> {
    const username = usernameInput.trim();
    const accountRows = await this.db
      .select({
        id: btcAdminAccount.id,
        username: btcAdminAccount.username,
        passwordHash: btcAdminAccount.passwordHash,
      })
      .from(btcAdminAccount)
      .where(eq(btcAdminAccount.username, username))
      .limit(1);
    const account = accountRows[0];
    if (!account) {
      throw new UnauthorizedException('账号或口令不正确');
    }
    const matched = await verifyPassword(password, account.passwordHash);
    if (!matched) {
      throw new UnauthorizedException('账号或口令不正确');
    }

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_MS);
    await this.db
      .delete(btcAdminSession)
      .where(lt(btcAdminSession.expiresAt, new Date()));
    await this.db.insert(btcAdminSession).values({
      adminId: account.id,
      tokenHash: this.hashToken(token),
      expiresAt,
    });

    return {
      token,
      session: {
        username: account.username,
        expiresAt: expiresAt.toISOString(),
      },
    };
  }

  async resolveSession(token: string): Promise<AdminSessionContext> {
    const rows = await this.db
      .select({
        adminId: btcAdminAccount.id,
        username: btcAdminAccount.username,
        expiresAt: btcAdminSession.expiresAt,
      })
      .from(btcAdminSession)
      .innerJoin(
        btcAdminAccount,
        eq(btcAdminSession.adminId, btcAdminAccount.id),
      )
      .where(
        and(
          eq(btcAdminSession.tokenHash, this.hashToken(token)),
          gt(btcAdminSession.expiresAt, new Date()),
        ),
      )
      .limit(1);
    const session = rows[0];
    if (!session) {
      throw new UnauthorizedException('登录已过期，请重新登录');
    }
    return session;
  }

  async logout(token: string | undefined): Promise<void> {
    if (!token) {
      return;
    }
    await this.db
      .delete(btcAdminSession)
      .where(eq(btcAdminSession.tokenHash, this.hashToken(token)));
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
