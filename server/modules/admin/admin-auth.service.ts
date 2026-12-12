import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { and, desc, eq, gt, lt } from 'drizzle-orm';

import {
  btcAdminAccount,
  btcAdminSession,
} from '@server/database/tables';
import { APP_DB } from '@server/database/db.module';
import type { AppDatabase } from '@server/database/db.module';
import type {
  AdminSessionInfo,
  AdminSessionList,
  AdminSessionSummary,
} from '@shared/api.interface';
import { AdminAuditService } from '@server/modules/admin-audit/admin-audit.service';
import { maskIp } from '@server/common/utils/client-ip';

import type { AdminSessionContext } from './admin-request.type';
import { ADMIN_SESSION_TTL_MS } from './admin-cookie';
import { AdminLockoutService } from './admin-lockout.service';
import { hashPassword, validatePasswordStrength, verifyPassword } from './password.util';

export interface AdminLoginResult {
  token: string;
  session: AdminSessionInfo;
}

export interface AdminLoginMeta {
  ipMasked: string;
  rawIp: string;
}

const GENERIC_LOGIN_ERROR = '账号或口令不正确';
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 64;
const LAST_SEEN_THROTTLE_MS = 60 * 1000;

@Injectable()
export class AdminAuthService {
  constructor(
    @Inject(APP_DB) private readonly db: AppDatabase,
    private readonly lockoutService: AdminLockoutService,
    private readonly auditService: AdminAuditService,
  ) {}

  async login(
    usernameInput: string,
    password: string,
    meta: AdminLoginMeta,
  ): Promise<AdminLoginResult> {
    const username = usernameInput.trim();
    try {
      await this.lockoutService.assertNotLocked(username, meta.rawIp);
    } catch (error: unknown) {
      if (
        error instanceof HttpException &&
        error.getStatus() === HttpStatus.TOO_MANY_REQUESTS
      ) {
        await this.auditService.record({
          action: 'login_failed',
          actor: username.slice(0, 64),
          ipMasked: meta.ipMasked,
          summary: '登录失败：尝试次数已达上限，账号或网络已锁定',
        });
      }
      throw error;
    }

    const accountRows = await this.db
      .select({
        id: btcAdminAccount.id,
        username: btcAdminAccount.username,
        passwordHash: btcAdminAccount.passwordHash,
        mustChangePassword: btcAdminAccount.mustChangePassword,
      })
      .from(btcAdminAccount)
      .where(eq(btcAdminAccount.username, username))
      .limit(1);
    const account = accountRows[0];
    const matched = account
      ? await verifyPassword(password, account.passwordHash)
      : false;

    if (!account || !matched) {
      await this.lockoutService.registerFailure(username, meta.rawIp);
      await this.auditService.record({
        action: 'login_failed',
        actor: username.slice(0, 64),
        ipMasked: meta.ipMasked,
        summary: `登录失败：${GENERIC_LOGIN_ERROR}`,
      });
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    await this.lockoutService.clearFailures(username, meta.rawIp);
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_MS);
    await this.db
      .delete(btcAdminSession)
      .where(lt(btcAdminSession.expiresAt, new Date()));
    await this.db.insert(btcAdminSession).values({
      adminId: account.id,
      tokenHash: this.hashToken(token),
      expiresAt,
      ipMasked: meta.ipMasked,
    });
    await this.auditService.record({
      action: 'login_success',
      actor: account.username,
      ipMasked: meta.ipMasked,
      summary: '登录成功',
    });

    return {
      token,
      session: {
        username: account.username,
        expiresAt: expiresAt.toISOString(),
        mustChangePassword: account.mustChangePassword,
      },
    };
  }

  async resolveSession(token: string): Promise<AdminSessionContext> {
    const rows = await this.db
      .select({
        sessionId: btcAdminSession.id,
        adminId: btcAdminAccount.id,
        username: btcAdminAccount.username,
        expiresAt: btcAdminSession.expiresAt,
        mustChangePassword: btcAdminAccount.mustChangePassword,
        lastSeenAt: btcAdminSession.lastSeenAt,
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
    const lastSeenAt = session.lastSeenAt?.getTime() ?? 0;
    if (Date.now() - lastSeenAt > LAST_SEEN_THROTTLE_MS) {
      await this.db
        .update(btcAdminSession)
        .set({ lastSeenAt: new Date(), updatedAt: new Date() })
        .where(eq(btcAdminSession.id, session.sessionId));
    }
    return {
      sessionId: session.sessionId,
      adminId: session.adminId,
      username: session.username,
      expiresAt: session.expiresAt,
      mustChangePassword: session.mustChangePassword,
    };
  }

  async logout(token: string | undefined): Promise<void> {
    if (!token) {
      return;
    }
    await this.db
      .delete(btcAdminSession)
      .where(eq(btcAdminSession.tokenHash, this.hashToken(token)));
  }

  async changePassword(
    context: AdminSessionContext,
    currentPassword: string,
    nextPassword: string,
    meta: AdminLoginMeta,
  ): Promise<AdminLoginResult> {
    const next = nextPassword.trim();
    if (
      next.length < PASSWORD_MIN_LENGTH ||
      next.length > PASSWORD_MAX_LENGTH
    ) {
      throw new BadRequestException(
        `新口令长度应为 ${PASSWORD_MIN_LENGTH}–${PASSWORD_MAX_LENGTH} 位`,
      );
    }
    const weakness = validatePasswordStrength(next, context.username);
    if (weakness) {
      throw new BadRequestException(weakness);
    }
    const rows = await this.db
      .select({ passwordHash: btcAdminAccount.passwordHash })
      .from(btcAdminAccount)
      .where(eq(btcAdminAccount.id, context.adminId))
      .limit(1);
    const account = rows[0];
    if (!account) {
      throw new NotFoundException('账号不存在');
    }
    const matched = await verifyPassword(currentPassword, account.passwordHash);
    if (!matched) {
      throw new BadRequestException('当前口令不正确');
    }
    if (currentPassword === next) {
      throw new BadRequestException('新口令不能与当前口令相同');
    }
    const passwordHash = await hashPassword(next);
    const now = new Date();
    await this.db
      .update(btcAdminAccount)
      .set({
        passwordHash,
        mustChangePassword: false,
        passwordUpdatedAt: now,
        updatedAt: now,
      })
      .where(eq(btcAdminAccount.id, context.adminId));
    await this.db
      .delete(btcAdminSession)
      .where(eq(btcAdminSession.adminId, context.adminId));

    // 旧 token 全部失效，给当前浏览器换发一把新 token
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_MS);
    await this.db.insert(btcAdminSession).values({
      adminId: context.adminId,
      tokenHash: this.hashToken(token),
      expiresAt,
      ipMasked: meta.ipMasked,
    });
    return {
      token,
      session: {
        username: context.username,
        expiresAt: expiresAt.toISOString(),
        mustChangePassword: false,
      },
    };
  }

  async listSessions(
    currentSessionId: string,
  ): Promise<AdminSessionList> {
    const rows = await this.db
      .select({
        id: btcAdminSession.id,
        username: btcAdminAccount.username,
        ipMasked: btcAdminSession.ipMasked,
        createdAt: btcAdminSession.createdAt,
        lastSeenAt: btcAdminSession.lastSeenAt,
      })
      .from(btcAdminSession)
      .innerJoin(
        btcAdminAccount,
        eq(btcAdminSession.adminId, btcAdminAccount.id),
      )
      .where(gt(btcAdminSession.expiresAt, new Date()))
      .orderBy(desc(btcAdminSession.lastSeenAt))
      .limit(50);
    const items: AdminSessionSummary[] = rows.map((row) => ({
      id: row.id,
      username: row.username,
      ipMasked: maskIp(row.ipMasked),
      createdAt: row.createdAt.toISOString(),
      lastSeenAt: row.lastSeenAt.toISOString(),
      isCurrent: row.id === currentSessionId,
    }));
    return { items };
  }

  async revokeSession(
    sessionId: string,
    actor: string,
    ipMasked: string,
  ): Promise<void> {
    const rows = await this.db
      .select({
        id: btcAdminSession.id,
        username: btcAdminAccount.username,
      })
      .from(btcAdminSession)
      .innerJoin(
        btcAdminAccount,
        eq(btcAdminSession.adminId, btcAdminAccount.id),
      )
      .where(eq(btcAdminSession.id, sessionId))
      .limit(1);
    const target = rows[0];
    if (!target) {
      throw new NotFoundException('会话不存在或已失效');
    }
    await this.db
      .delete(btcAdminSession)
      .where(eq(btcAdminSession.id, sessionId));
    await this.auditService.record({
      action: 'session_revoke',
      actor,
      ipMasked,
      summary: `强制下线会话：账号 ${target.username}，会话 ${sessionId}`,
    });
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
