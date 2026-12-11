import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';
import { createHash, randomBytes } from 'crypto';
import { and, desc, eq, sql } from 'drizzle-orm';

import { APP_DB } from '@server/database/db.module';
import type { AppDatabase } from '@server/database/db.module';
import { apiKey } from '@server/database/tables';
import { AdminAuditService } from '@server/modules/admin-audit/admin-audit.service';
import type {
  AdminApiKeySummary,
  AdminCreateApiKeyRequest,
  AdminCreateApiKeyResult,
} from '@shared/api.interface';

import type { ApiKeyContext } from './api-key.types';

const MINUTE_MS = 60_000;
const MAX_TRACKED_KEYS = 2000;
const KEY_PREFIX = 'bk_';
const KEY_PREFIX_LENGTH = 11;
const KEY_SUFFIX_LENGTH = 4;

interface ApiKeyRow {
  id: string;
  name: string;
  keyPrefix: string;
  keySuffix: string;
  keyHash: string;
  quotaPerMinute: number;
  quotaTotal: number;
  usedTotal: number;
  lastUsedAt: Date | null;
  revoked: boolean;
  revokedAt: Date | null;
  createdBy: string;
  createdAt: Date;
}

const quotaError = (message: string): HttpException =>
  new HttpException(
    { error: { code: 'TOO_MANY_REQUESTS', message } },
    HttpStatus.TOO_MANY_REQUESTS,
  );

@Injectable()
export class ApiKeyService {
  /** 每分钟配额走进程内滑动窗口，累计配额与最后使用时间落库 */
  private readonly buckets = new Map<string, number[]>();

  constructor(
    @Inject(APP_DB) private readonly db: AppDatabase,
    private readonly auditService: AdminAuditService,
  ) {}

  async list(): Promise<AdminApiKeySummary[]> {
    const rows = await this.db
      .select()
      .from(apiKey)
      .orderBy(desc(apiKey.createdAt))
      .limit(200);
    return rows.map((row) => this.toSummary(row));
  }

  async create(
    input: AdminCreateApiKeyRequest,
    actor: string,
    ipMasked: string,
  ): Promise<AdminCreateApiKeyResult> {
    const plainKey = `${KEY_PREFIX}${randomBytes(24).toString('base64url')}`;
    const inserted = await this.db
      .insert(apiKey)
      .values({
        name: input.name.trim(),
        keyPrefix: plainKey.slice(0, KEY_PREFIX_LENGTH),
        keySuffix: plainKey.slice(-KEY_SUFFIX_LENGTH),
        keyHash: this.hashKey(plainKey),
        quotaPerMinute: input.quotaPerMinute,
        quotaTotal: input.quotaTotal,
        createdBy: actor,
      })
      .returning();
    const row = inserted[0];
    if (!row) {
      throw new NotFoundException('API key 创建失败，请重试');
    }
    const item = this.toSummary(row);
    await this.auditService.record({
      action: 'api_key_create',
      actor,
      ipMasked,
      summary: `签发 API key：${item.name}（${item.maskedKey}），每分钟 ${item.quotaPerMinute} 次，累计 ${item.quotaTotal === 0 ? '不限' : `${item.quotaTotal} 次`}`,
    });
    return { key: plainKey, item };
  }

  async revoke(
    id: string,
    actor: string,
    ipMasked: string,
  ): Promise<void> {
    const rows = await this.db
      .select()
      .from(apiKey)
      .where(eq(apiKey.id, id))
      .limit(1);
    const target = rows[0];
    if (!target) {
      throw new NotFoundException('API key 不存在');
    }
    if (target.revoked) {
      return;
    }
    const now = new Date();
    await this.db
      .update(apiKey)
      .set({ revoked: true, revokedAt: now, updatedAt: now })
      .where(eq(apiKey.id, id));
    this.buckets.delete(id);
    await this.auditService.record({
      action: 'api_key_revoke',
      actor,
      ipMasked,
      summary: `吊销 API key：${target.name}（${this.masked(target.keyPrefix, target.keySuffix)}）`,
    });
  }

  /** 校验 Authorization 里的 key 并计入配额；失败直接抛 401 / 429 */
  async consume(
    token: string,
    response: Response,
  ): Promise<ApiKeyContext> {
    const rows = await this.db
      .select()
      .from(apiKey)
      .where(eq(apiKey.keyHash, this.hashKey(token)))
      .limit(1);
    const row = rows[0];
    if (!row) {
      throw new UnauthorizedException(
        'API key 无效，请检查 Authorization: Bearer 里的 key',
      );
    }
    if (row.revoked) {
      throw new UnauthorizedException(
        '这把 API key 已失效，请向管理员申请新的 key',
      );
    }

    const waitSeconds = this.peekMinuteQuota(row.id, row.quotaPerMinute);
    if (waitSeconds !== null) {
      response.setHeader('Retry-After', String(waitSeconds));
      throw quotaError(
        `这把 API key 每分钟最多调用 ${row.quotaPerMinute} 次，请 ${waitSeconds} 秒后再试。`,
      );
    }

    const now = new Date();
    const updated = await this.db
      .update(apiKey)
      .set({
        usedTotal: sql`${apiKey.usedTotal} + 1`,
        lastUsedAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(apiKey.id, row.id),
          eq(apiKey.revoked, false),
          sql`(${apiKey.quotaTotal} = 0 OR ${apiKey.usedTotal} < ${apiKey.quotaTotal})`,
        ),
      )
      .returning({ usedTotal: apiKey.usedTotal });
    const usage = updated[0];
    if (!usage) {
      response.setHeader('Retry-After', '3600');
      throw quotaError(
        `这把 API key 的累计调用额度（${row.quotaTotal} 次）已用完，请联系管理员调整额度或签发新的 key。`,
      );
    }

    this.hitMinuteQuota(row.id);
    return {
      id: row.id,
      name: row.name,
      quotaPerMinute: row.quotaPerMinute,
      quotaTotal: row.quotaTotal,
      usedTotal: Number(usage.usedTotal),
    };
  }

  private peekMinuteQuota(
    keyId: string,
    limit: number,
  ): number | null {
    const now = Date.now();
    const hits = (this.buckets.get(keyId) ?? []).filter(
      (stamp: number) => now - stamp < MINUTE_MS,
    );
    this.buckets.set(keyId, hits);
    if (hits.length < limit) {
      return null;
    }
    const oldest = hits[0] ?? now;
    return Math.max(1, Math.ceil((oldest + MINUTE_MS - now) / 1000));
  }

  private hitMinuteQuota(keyId: string): void {
    const hits = this.buckets.get(keyId) ?? [];
    hits.push(Date.now());
    if (this.buckets.size > MAX_TRACKED_KEYS && !this.buckets.has(keyId)) {
      const oldestKey = this.buckets.keys().next().value;
      if (typeof oldestKey === 'string') {
        this.buckets.delete(oldestKey);
      }
    }
    this.buckets.set(keyId, hits);
  }

  private hashKey(key: string): string {
    return createHash('sha256').update(key).digest('hex');
  }

  private masked(prefix: string, suffix: string): string {
    return `${prefix}…${suffix}`;
  }

  private toSummary(row: ApiKeyRow): AdminApiKeySummary {
    return {
      id: row.id,
      name: row.name,
      maskedKey: this.masked(row.keyPrefix, row.keySuffix),
      quotaPerMinute: row.quotaPerMinute,
      quotaTotal: row.quotaTotal,
      usedTotal: Number(row.usedTotal),
      lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
      revoked: row.revoked,
      revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      createdBy: row.createdBy,
    };
  }
}
