import { Inject, Injectable, Logger } from '@nestjs/common';
import { PG_DATABASE } from '@lark-apaas/fullstack-nestjs-core';
import type { PostgresJsDatabase } from '@lark-apaas/fullstack-nestjs-core';
import { and, count, desc, eq, gte, ilike, lt } from 'drizzle-orm';

import { adminAuditLog } from '@server/database/schema';
import { parseQueryDateRange } from '@server/modules/query-log/query-date';
import type {
  AdminAuditAction,
  AdminAuditEntry,
  AdminAuditFilter,
  AdminAuditPage,
} from '@shared/api.interface';
import { ADMIN_AUDIT_ACTION_LABELS } from '@shared/api.interface';

export interface AdminAuditInput {
  action: AdminAuditAction;
  actor: string;
  ipMasked: string;
  summary: string;
}

const MAX_PAGE_SIZE = 100;

@Injectable()
export class AdminAuditService {
  private readonly logger = new Logger(AdminAuditService.name);

  constructor(@Inject(PG_DATABASE) private readonly db: PostgresJsDatabase) {}

  async record(input: AdminAuditInput): Promise<void> {
    try {
      await this.db.insert(adminAuditLog).values({
        action: input.action,
        actor: input.actor.slice(0, 64),
        ipMasked: input.ipMasked.slice(0, 48),
        summary: input.summary.slice(0, 1000),
      });
    } catch (error: unknown) {
      this.logger.error(
        `写审计日志失败：${input.action}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async list(
    filter: AdminAuditFilter,
    page: number,
    pageSize: number,
  ): Promise<AdminAuditPage> {
    const safePage = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
    const safeSize =
      Number.isFinite(pageSize) && pageSize > 0
        ? Math.min(Math.floor(pageSize), MAX_PAGE_SIZE)
        : 20;
    const range = parseQueryDateRange(filter.from, filter.to);
    const conditions = [
      filter.action ? eq(adminAuditLog.action, filter.action) : undefined,
      filter.actor ? ilike(adminAuditLog.actor, `%${filter.actor}%`) : undefined,
      range.from ? gte(adminAuditLog.createdAt, range.from) : undefined,
      range.toExclusive
        ? lt(adminAuditLog.createdAt, range.toExclusive)
        : undefined,
    ].filter((item): item is NonNullable<typeof item> => item !== undefined);

    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const totalRows = await this.db
      .select({ value: count() })
      .from(adminAuditLog)
      .where(where);
    const rows = await this.db
      .select({
        id: adminAuditLog.id,
        action: adminAuditLog.action,
        actor: adminAuditLog.actor,
        ipMasked: adminAuditLog.ipMasked,
        summary: adminAuditLog.summary,
        createdAt: adminAuditLog.createdAt,
      })
      .from(adminAuditLog)
      .where(where)
      .orderBy(desc(adminAuditLog.createdAt))
      .limit(safeSize)
      .offset((safePage - 1) * safeSize);

    const items: AdminAuditEntry[] = rows.map((row) => {
      const action: AdminAuditAction = this.isKnownAction(row.action)
        ? row.action
        : 'login_failed';
      return {
        id: row.id,
        action,
        actionLabel: ADMIN_AUDIT_ACTION_LABELS[action],
        actor: row.actor,
        ipMasked: row.ipMasked,
        summary: row.summary,
        createdAt: row.createdAt.toISOString(),
      };
    });

    return {
      items,
      total: Number(totalRows[0]?.value ?? 0),
      page: safePage,
      pageSize: safeSize,
    };
  }

  private isKnownAction(value: string): value is AdminAuditAction {
    return Object.prototype.hasOwnProperty.call(
      ADMIN_AUDIT_ACTION_LABELS,
      value,
    );
  }
}
