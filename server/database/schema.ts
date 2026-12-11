/* eslint-disable */
/** auto generated, do not edit */
import { sql } from 'drizzle-orm';
import { bigint, boolean, index, integer, jsonb, pgTable, text, uniqueIndex, uuid, varchar, customType } from "drizzle-orm/pg-core"

export const customTimestamptz = customType<{
  data: Date;
  driverData: string;
  config: { precision?: number };
}>({
  dataType(config) {
    const precision = typeof config?.precision !== 'undefined'
      ? ` (${config.precision})`
      : '';
    return `timestamptz${precision}`;
  },
  toDriver(value: Date | string | number) {
    if (value == null) return value as any;
    if (typeof value === 'number') return new Date(value).toISOString();
    if (typeof value === 'string') return value;
    if (value instanceof Date) return value.toISOString();
    throw new Error('Invalid timestamp value');
  },
  fromDriver(value: string | Date): Date {
    if (value instanceof Date) return value;
    return new Date(value);
  },
});

export const userProfile = customType<{
  data: string;
  driverData: string;
}>({
  dataType() {
    return 'user_profile';
  },
  toDriver(value: string) {
    return sql`ROW(${value})::user_profile`;
  },
  fromDriver(value: string) {
    const [userId] = value.slice(1, -1).split(',');
    return userId.trim();
  },
});

export type FileAttachment = {
  bucket_id: string;
  file_path: string;
};

export const fileAttachment = customType<{
  data: FileAttachment;
  driverData: string;
}>({
  dataType() {
    return 'file_attachment';
  },
  toDriver(value: FileAttachment) {
    return sql`ROW(${value.bucket_id},${value.file_path})::file_attachment`;
  },
  fromDriver(value: string): FileAttachment {
    const [bucketId, filePath] = value.slice(1, -1).split(',');
    return { bucket_id: bucketId.trim(), file_path: filePath.trim() };
  },
});

export function escapeLiteral(str: string): string {
  return "'" + str.replace(/'/g, "''") + "'";
}

export const userProfileArray = customType<{
  data: string[];
  driverData: string;
}>({
  dataType() {
    return 'user_profile[]';
  },
  toDriver(value: string[]) {
    if (!value || value.length === 0) {
      return sql`'{}'::user_profile[]`;
    }
    const elements = value.map(id => `ROW(${escapeLiteral(id)})::user_profile`).join(',');
    return sql.raw(`ARRAY[${elements}]::user_profile[]`);
  },
  fromDriver(value: string): string[] {
    if (!value || value === '{}') return [];
    const inner = value.slice(1, -1);
    const matches = inner.match(/\([^)]*\)/g) || [];
    return matches.map(m => m.slice(1, -1).split(',')[0].trim());
  },
});

export const fileAttachmentArray = customType<{
  data: FileAttachment[];
  driverData: string;
}>({
  dataType() {
    return 'file_attachment[]';
  },
  toDriver(value: FileAttachment[]) {
    if (!value || value.length === 0) {
      return sql`'{}'::file_attachment[]`;
    }
    const elements = value.map(f =>
      `ROW(${escapeLiteral(f.bucket_id)},${escapeLiteral(f.file_path)})::file_attachment`
    ).join(',');
    return sql.raw(`ARRAY[${elements}]::file_attachment[]`);
  },
  fromDriver(value: string): FileAttachment[] {
    if (!value || value === '{}') return [];
    const inner = value.slice(1, -1);
    const matches = inner.match(/\([^)]*\)/g) || [];
    return matches.map(m => {
      const [bucketId, filePath] = m.slice(1, -1).split(',');
      return { bucket_id: bucketId.trim(), file_path: filePath.trim() };
    });
  },
});

export const apiKey = pgTable("api_key", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 64 }).notNull(),
  keyPrefix: varchar("key_prefix", { length: 24 }).notNull(),
  keySuffix: varchar("key_suffix", { length: 8 }).notNull(),
  keyHash: varchar("key_hash", { length: 64 }).notNull().unique(),
  quotaPerMinute: integer("quota_per_minute").notNull().default(60),
  quotaTotal: integer("quota_total").notNull().default(10000),
  usedTotal: bigint("used_total", { mode: 'number' }).notNull().default(0),
  lastUsedAt: customTimestamptz("last_used_at", { precision: 6 }),
  revoked: boolean("revoked").notNull().default(false),
  revokedAt: customTimestamptz("revoked_at", { precision: 6 }),
  createdBy: varchar("created_by", { length: 64 }).notNull(),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 6 }).notNull().default(sql`now()`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 6 }).notNull().default(sql`now()`),
}, (table) => [
  uniqueIndex("api_key_key_hash_key").on(table.keyHash),
  index("idx_api_key_revoked").on(table.revoked),
]);

export const billShareLink = pgTable("bill_share_link", {
  id: uuid("id").primaryKey().defaultRandom(),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  chain: varchar("chain", { length: 16 }).notNull(),
  address: varchar("address", { length: 120 }).notNull(),
  expiresAt: customTimestamptz("expires_at", { precision: 6 }).notNull(),
  maxViews: integer("max_views").notNull().default(100),
  viewCount: integer("view_count").notNull().default(0),
  revoked: boolean("revoked").notNull().default(false),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 6 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 6 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  uniqueIndex("bill_share_link_token_hash_key").on(table.tokenHash),
  index("idx_bill_share_link_expires_at").on(table.expiresAt),
]);

export const adminConfig = pgTable("admin_config", {
  key: varchar("key", { length: 64 }).primaryKey(),
  /**
   * @type { chains?: { btc: string, eth: string, tron: string, sol: string, bsc: string }, thresholds?: { freshMaxTxCount: number, longIdleDays: number, concentrationRatio: number, unconfirmedRatio: number }, copy?: { disclaimer: string, conclusionScopeLine: string, scopeNote: string, unknownHeadline: string, failureReasonUnavailable: string } }
   */
  value: jsonb("value").notNull(),
  updatedBy: varchar("updated_by", { length: 64 }).notNull(),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 6 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 6 }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const adminAuditLog = pgTable("admin_audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  action: varchar("action", { length: 32 }).notNull(),
  actor: varchar("actor", { length: 64 }).notNull(),
  ipMasked: varchar("ip_masked", { length: 48 }).notNull(),
  summary: text("summary").notNull(),
  createdAt: customTimestamptz("created_at", { precision: 6 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 6 }).notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("idx_admin_audit_log_created_at").on(table.createdAt),
  index("idx_admin_audit_log_action").on(table.action),
  index("idx_admin_audit_log_actor").on(table.actor),
]);

export const adminLoginAttempt = pgTable("admin_login_attempt", {
  id: uuid("id").primaryKey().defaultRandom(),
  scope: varchar("scope", { length: 16 }).notNull(),
  attemptKey: varchar("attempt_key", { length: 128 }).notNull(),
  failCount: integer("fail_count").notNull().default(0),
  lockedUntil: customTimestamptz("locked_until", { precision: 6 }),
  lastFailedAt: customTimestamptz("last_failed_at", { precision: 6 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 6 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 6 }).notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  uniqueIndex("admin_login_attempt_scope_key_uq").on(table.scope, table.attemptKey),
]);

export const btcAdminSession = pgTable("btc_admin_session", {
  id: uuid("id").primaryKey().defaultRandom(),
  adminId: uuid("admin_id").notNull(),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  expiresAt: customTimestamptz("expires_at", { precision: 6 }).notNull(),
  ipMasked: varchar("ip_masked", { length: 48 }).notNull(),
  lastSeenAt: customTimestamptz("last_seen_at", { precision: 6 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 6 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 6 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  uniqueIndex("btc_admin_session_token_hash_key").on(table.tokenHash),
  index("idx_btc_admin_session_expires_at").on(table.expiresAt),
]);

export const btcAdminAccount = pgTable("btc_admin_account", {
  id: uuid("id").primaryKey().defaultRandom(),
  username: varchar("username", { length: 64 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  mustChangePassword: boolean("must_change_password").notNull().default(true),
  passwordUpdatedAt: customTimestamptz("password_updated_at", { precision: 6 }),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 6 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 6 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  uniqueIndex("btc_admin_account_username_key").on(table.username),
]);

export const btcQueryRecord = pgTable("btc_query_record", {
  id: uuid("id").primaryKey().defaultRandom(),
  address: varchar("address", { length: 120 }).notNull(),
  success: boolean("success").notNull().default(false),
  fundedSat: bigint("funded_sat", { mode: 'number' }).notNull().default(0),
  spentSat: bigint("spent_sat", { mode: 'number' }).notNull().default(0),
  txCount: integer("tx_count").notNull().default(0),
  queriedAt: customTimestamptz("queried_at", { precision: 6 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  ipMasked: varchar("ip_masked", { length: 48 }).notNull(),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 6 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 6 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  index("idx_btc_query_record_queried_at").on(table.queriedAt),
  index("idx_btc_query_record_address").on(table.address),
]);

// table aliases
export const adminAuditLogTable = adminAuditLog;
export const adminConfigTable = adminConfig;
export const adminLoginAttemptTable = adminLoginAttempt;
export const apiKeyTable = apiKey;
export const billShareLinkTable = billShareLink;
export const btcAdminAccountTable = btcAdminAccount;
export const btcAdminSessionTable = btcAdminSession;
export const btcQueryRecordTable = btcQueryRecord;
