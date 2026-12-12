import { hashPassword, validatePasswordStrength } from '@server/modules/admin/password.util';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import { resolveDatabaseUrl } from './db.module';
import { btcAdminAccount } from './tables';

/** 自建部署的空库初始化 DDL：全部语句可重复执行 */
export const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS admin_config (
    key varchar(64) PRIMARY KEY,
    value jsonb NOT NULL,
    updated_by varchar(64) NOT NULL,
    _created_at timestamptz(6) NOT NULL DEFAULT now(),
    _updated_at timestamptz(6) NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS admin_audit_log (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    action varchar(32) NOT NULL,
    actor varchar(64) NOT NULL,
    ip_masked varchar(48) NOT NULL,
    summary text NOT NULL,
    created_at timestamptz(6) NOT NULL DEFAULT now(),
    _updated_at timestamptz(6) NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_admin_audit_log_created_at
    ON admin_audit_log (created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_admin_audit_log_action
    ON admin_audit_log (action)`,
  `CREATE INDEX IF NOT EXISTS idx_admin_audit_log_actor
    ON admin_audit_log (actor)`,
  `CREATE TABLE IF NOT EXISTS admin_login_attempt (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    scope varchar(16) NOT NULL,
    attempt_key varchar(128) NOT NULL,
    fail_count integer NOT NULL DEFAULT 0,
    locked_until timestamptz(6),
    last_failed_at timestamptz(6) NOT NULL DEFAULT now(),
    _created_at timestamptz(6) NOT NULL DEFAULT now(),
    _updated_at timestamptz(6) NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS admin_login_attempt_scope_key_uq
    ON admin_login_attempt (scope, attempt_key)`,
  `CREATE TABLE IF NOT EXISTS btc_admin_account (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    username varchar(64) NOT NULL UNIQUE,
    password_hash varchar(255) NOT NULL,
    must_change_password boolean NOT NULL DEFAULT true,
    password_updated_at timestamptz(6),
    _created_at timestamptz(6) NOT NULL DEFAULT now(),
    _updated_at timestamptz(6) NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS btc_admin_account_username_key
    ON btc_admin_account (username)`,
  `CREATE TABLE IF NOT EXISTS btc_admin_session (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id uuid NOT NULL REFERENCES btc_admin_account (id) ON DELETE CASCADE,
    token_hash varchar(64) NOT NULL UNIQUE,
    expires_at timestamptz(6) NOT NULL,
    ip_masked varchar(48) NOT NULL,
    last_seen_at timestamptz(6) NOT NULL DEFAULT now(),
    _created_at timestamptz(6) NOT NULL DEFAULT now(),
    _updated_at timestamptz(6) NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS btc_admin_session_token_hash_key
    ON btc_admin_session (token_hash)`,
  `CREATE INDEX IF NOT EXISTS idx_btc_admin_session_expires_at
    ON btc_admin_session (expires_at)`,
  `CREATE TABLE IF NOT EXISTS btc_query_record (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    address varchar(120) NOT NULL,
    success boolean NOT NULL DEFAULT false,
    funded_sat bigint NOT NULL DEFAULT 0,
    spent_sat bigint NOT NULL DEFAULT 0,
    tx_count integer NOT NULL DEFAULT 0,
    queried_at timestamptz(6) NOT NULL DEFAULT now(),
    ip_masked varchar(48) NOT NULL,
    _created_at timestamptz(6) NOT NULL DEFAULT now(),
    _updated_at timestamptz(6) NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_btc_query_record_queried_at
    ON btc_query_record (queried_at)`,
  `CREATE INDEX IF NOT EXISTS idx_btc_query_record_address
    ON btc_query_record (address)`,
  `CREATE TABLE IF NOT EXISTS bill_share_link (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    token_hash varchar(64) NOT NULL,
    chain varchar(16) NOT NULL,
    address varchar(120) NOT NULL,
    expires_at timestamptz(6) NOT NULL,
    max_views integer NOT NULL DEFAULT 100,
    view_count integer NOT NULL DEFAULT 0,
    revoked boolean NOT NULL DEFAULT false,
    _created_at timestamptz(6) NOT NULL DEFAULT now(),
    _updated_at timestamptz(6) NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS bill_share_link_token_hash_key
    ON bill_share_link (token_hash)`,
  `CREATE INDEX IF NOT EXISTS idx_bill_share_link_expires_at
    ON bill_share_link (expires_at)`,
  `CREATE TABLE IF NOT EXISTS api_key (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name varchar(64) NOT NULL,
    key_prefix varchar(24) NOT NULL,
    key_suffix varchar(8) NOT NULL,
    key_hash varchar(64) NOT NULL,
    quota_per_minute integer NOT NULL DEFAULT 60,
    quota_total integer NOT NULL DEFAULT 10000,
    used_total bigint NOT NULL DEFAULT 0,
    last_used_at timestamptz(6),
    revoked boolean NOT NULL DEFAULT false,
    revoked_at timestamptz(6),
    created_by varchar(64) NOT NULL,
    _created_at timestamptz(6) NOT NULL DEFAULT now(),
    _updated_at timestamptz(6) NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS api_key_key_hash_key
    ON api_key (key_hash)`,
  `CREATE INDEX IF NOT EXISTS idx_api_key_revoked
    ON api_key (revoked)`,
  `CREATE TABLE IF NOT EXISTS counter_event (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    namespace varchar(32) NOT NULL,
    bucket_key varchar(191) NOT NULL,
    event_at timestamptz(6) NOT NULL DEFAULT now(),
    meta jsonb,
    _created_at timestamptz(6) NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_counter_event_ns_bucket_at
    ON counter_event (namespace, bucket_key, event_at)`,
];

export type AdminSeedStatus = 'created' | 'exists' | 'password_missing';

export interface InitResult {
  createdTables: number;
  adminStatus: AdminSeedStatus;
  username: string;
}

export async function initDatabase(): Promise<InitResult> {
  const client = postgres(resolveDatabaseUrl(), {
    max: 1,
    connect_timeout: 10,
    onnotice: () => undefined,
  });
  try {
    for (const statement of SCHEMA_STATEMENTS) {
      await client.unsafe(statement);
    }
    const username = process.env.ADMIN_INITIAL_USERNAME?.trim() || 'admin';
    const password = process.env.ADMIN_INITIAL_PASSWORD?.trim() || '';
    const db = drizzle(client, { schema: { btcAdminAccount } });
    const existing = await db
      .select({ id: btcAdminAccount.id })
      .from(btcAdminAccount)
      .where(eq(btcAdminAccount.username, username))
      .limit(1);
    if (existing.length > 0) {
      return {
        createdTables: SCHEMA_STATEMENTS.length,
        adminStatus: 'exists',
        username,
      };
    }
    if (!password) {
      return {
        createdTables: SCHEMA_STATEMENTS.length,
        adminStatus: 'password_missing',
        username,
      };
    }
    if (validatePasswordStrength(password, username)) {
      // 初始口令强度不足（常见弱口令 / 纯数字纯字母 / 缺字母或数字），不建号，提示更换后重跑
      return {
        createdTables: SCHEMA_STATEMENTS.length,
        adminStatus: 'password_missing',
        username,
      };
    }
    const inserted = await db
      .insert(btcAdminAccount)
      .values({
        username,
        passwordHash: await hashPassword(password),
      })
      .onConflictDoNothing({ target: btcAdminAccount.username })
      .returning({ id: btcAdminAccount.id });
    return {
      createdTables: SCHEMA_STATEMENTS.length,
      adminStatus: inserted.length > 0 ? 'created' : 'exists',
      username,
    };
  } finally {
    await client.end({ timeout: 5 });
  }
}
