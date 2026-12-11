import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

const timestamptz = (name: string) =>
  timestamp(name, { withTimezone: true, precision: 6, mode: 'date' });

const createdAt = () => timestamptz('_created_at').notNull().defaultNow();
const updatedAt = () => timestamptz('_updated_at').notNull().defaultNow();

export const adminConfig = pgTable('admin_config', {
  key: varchar('key', { length: 64 }).primaryKey(),
  value: jsonb('value').notNull(),
  updatedBy: varchar('updated_by', { length: 64 }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const adminAuditLog = pgTable(
  'admin_audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    action: varchar('action', { length: 32 }).notNull(),
    actor: varchar('actor', { length: 64 }).notNull(),
    ipMasked: varchar('ip_masked', { length: 48 }).notNull(),
    summary: text('summary').notNull(),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index('idx_admin_audit_log_created_at').on(table.createdAt),
    index('idx_admin_audit_log_action').on(table.action),
    index('idx_admin_audit_log_actor').on(table.actor),
  ],
);

export const adminLoginAttempt = pgTable(
  'admin_login_attempt',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    scope: varchar('scope', { length: 16 }).notNull(),
    attemptKey: varchar('attempt_key', { length: 128 }).notNull(),
    failCount: integer('fail_count').notNull().default(0),
    lockedUntil: timestamptz('locked_until'),
    lastFailedAt: timestamptz('last_failed_at').notNull().defaultNow(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex('admin_login_attempt_scope_key_uq').on(
      table.scope,
      table.attemptKey,
    ),
  ],
);

export const btcAdminSession = pgTable(
  'btc_admin_session',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    adminId: uuid('admin_id').notNull(),
    tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
    expiresAt: timestamptz('expires_at').notNull(),
    ipMasked: varchar('ip_masked', { length: 48 }).notNull(),
    lastSeenAt: timestamptz('last_seen_at').notNull().defaultNow(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex('btc_admin_session_token_hash_key').on(table.tokenHash),
    index('idx_btc_admin_session_expires_at').on(table.expiresAt),
  ],
);

export const btcAdminAccount = pgTable(
  'btc_admin_account',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    username: varchar('username', { length: 64 }).notNull().unique(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    mustChangePassword: boolean('must_change_password')
      .notNull()
      .default(true),
    passwordUpdatedAt: timestamptz('password_updated_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex('btc_admin_account_username_key').on(table.username),
  ],
);

export const btcQueryRecord = pgTable(
  'btc_query_record',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    address: varchar('address', { length: 120 }).notNull(),
    success: boolean('success').notNull().default(false),
    fundedSat: bigint('funded_sat', { mode: 'number' }).notNull().default(0),
    spentSat: bigint('spent_sat', { mode: 'number' }).notNull().default(0),
    txCount: integer('tx_count').notNull().default(0),
    queriedAt: timestamptz('queried_at').notNull().defaultNow(),
    ipMasked: varchar('ip_masked', { length: 48 }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index('idx_btc_query_record_queried_at').on(table.queriedAt),
    index('idx_btc_query_record_address').on(table.address),
  ],
);

export const apiKey = pgTable(
  'api_key',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 64 }).notNull(),
    keyPrefix: varchar('key_prefix', { length: 24 }).notNull(),
    keySuffix: varchar('key_suffix', { length: 8 }).notNull(),
    keyHash: varchar('key_hash', { length: 64 }).notNull(),
    quotaPerMinute: integer('quota_per_minute').notNull().default(60),
    quotaTotal: integer('quota_total').notNull().default(10000),
    usedTotal: bigint('used_total', { mode: 'number' }).notNull().default(0),
    lastUsedAt: timestamptz('last_used_at'),
    revoked: boolean('revoked').notNull().default(false),
    revokedAt: timestamptz('revoked_at'),
    createdBy: varchar('created_by', { length: 64 }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex('api_key_key_hash_key').on(table.keyHash),
    index('idx_api_key_revoked').on(table.revoked),
  ],
);

export const billShareLink = pgTable(
  'bill_share_link',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tokenHash: varchar('token_hash', { length: 64 }).notNull(),
    chain: varchar('chain', { length: 16 }).notNull(),
    address: varchar('address', { length: 120 }).notNull(),
    expiresAt: timestamptz('expires_at').notNull(),
    maxViews: integer('max_views').notNull().default(100),
    viewCount: integer('view_count').notNull().default(0),
    revoked: boolean('revoked').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex('bill_share_link_token_hash_key').on(table.tokenHash),
    index('idx_bill_share_link_expires_at').on(table.expiresAt),
  ],
);

/**
 * 通用事件计数表：限流计数、API key 分钟配额、站点 429、登录锁定、
 * 上游样本与 429 全部落这一张表，按 namespace + bucket_key + 时间窗聚合，
 * 重启不清零、多实例共用。meta 存可选结构化附带信息（如样本耗时、是否成功）。
 */
export const counterEvent = pgTable(
  'counter_event',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    namespace: varchar('namespace', { length: 32 }).notNull(),
    bucketKey: varchar('bucket_key', { length: 191 }).notNull(),
    eventAt: timestamptz('event_at').notNull().defaultNow(),
    meta: jsonb('meta'),
    createdAt: createdAt(),
  },
  (table) => [
    index('idx_counter_event_ns_bucket_at').on(
      table.namespace,
      table.bucketKey,
      table.eventAt,
    ),
  ],
);
