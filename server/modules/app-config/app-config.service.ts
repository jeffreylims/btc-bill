import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { PG_DATABASE } from '@lark-apaas/fullstack-nestjs-core';
import type { PostgresJsDatabase } from '@lark-apaas/fullstack-nestjs-core';

import { adminConfig } from '@server/database/schema';
import type {
  AdminChainAvailability,
  AdminConfigKey,
  AdminConfigSnapshot,
  AdminCopyConfig,
  AdminVerdictThresholds,
  ChainAvailabilityState,
} from '@shared/api.interface';

import { AdminAuditService } from '@server/modules/admin-audit/admin-audit.service';

import {
  DEFAULT_CHAIN_AVAILABILITY,
  DEFAULT_CONFIG_SNAPSHOT,
  DEFAULT_COPY_CONFIG,
  DEFAULT_VERDICT_THRESHOLDS,
} from './app-config.defaults';

const CACHE_TTL_MS = 3000;
const CHAIN_ORDER: Array<keyof AdminChainAvailability> = [
  'btc',
  'eth',
  'tron',
  'sol',
  'bsc',
];
const SUMMARY_LIMIT = 600;

interface ConfigRow {
  key: string;
  value: unknown;
  updatedBy: string;
  updatedAt: Date;
}

@Injectable()
export class AppConfigService {
  private readonly logger = new Logger(AppConfigService.name);
  private cache: { snapshot: AdminConfigSnapshot; expiresAt: number } | null =
    null;

  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
    private readonly auditService: AdminAuditService,
  ) {}

  async getSnapshot(): Promise<AdminConfigSnapshot> {
    const now = Date.now();
    if (this.cache && this.cache.expiresAt > now) {
      return this.cache.snapshot;
    }
    const snapshot = await this.loadSnapshot();
    this.cache = { snapshot, expiresAt: now + CACHE_TTL_MS };
    return snapshot;
  }

  async getChains(): Promise<AdminChainAvailability> {
    return (await this.getSnapshot()).chains;
  }

  async getThresholds(): Promise<AdminVerdictThresholds> {
    return (await this.getSnapshot()).thresholds;
  }

  async getCopy(): Promise<AdminCopyConfig> {
    return (await this.getSnapshot()).copy;
  }

  async update(
    key: AdminConfigKey,
    value: unknown,
    actor: string,
    ipMasked = '',
  ): Promise<AdminConfigSnapshot> {
    const before = await this.loadSnapshot();
    const normalized = this.normalizeValue(key, value);
    const summary = this.buildChangeSummary(key, before, normalized);
    await this.db
      .insert(adminConfig)
      .values({
        key,
        value: normalized,
        updatedBy: actor,
      })
      .onConflictDoUpdate({
        target: adminConfig.key,
        set: {
          value: normalized,
          updatedBy: actor,
          updatedAt: new Date(),
        },
      });
    this.cache = null;
    await this.auditService.record({
      action: 'config_change',
      actor,
      ipMasked,
      summary,
    });
    return this.loadSnapshot();
  }

  private async loadSnapshot(): Promise<AdminConfigSnapshot> {
    let rows: ConfigRow[];
    try {
      rows = await this.db
        .select({
          key: adminConfig.key,
          value: adminConfig.value,
          updatedBy: adminConfig.updatedBy,
          updatedAt: adminConfig.updatedAt,
        })
        .from(adminConfig);
    } catch (error: unknown) {
      this.logger.error(
        '读取配置失败，使用默认配置',
        error instanceof Error ? error.stack : String(error),
      );
      return DEFAULT_CONFIG_SNAPSHOT;
    }
    const map = new Map<string, ConfigRow>();
    for (const row of rows) {
      map.set(row.key, row);
    }
    const snapshot: AdminConfigSnapshot = {
      chains: this.parseChains(map.get('chains.availability')?.value),
      thresholds: this.parseThresholds(map.get('verdict.thresholds')?.value),
      copy: this.parseCopy(map.get('copy.factual')?.value),
      updatedAt: null,
      updatedBy: '',
    };
    const touched = Array.from(map.values())
      .filter((row: ConfigRow) => this.isKnownKey(row.key))
      .sort(
        (left: ConfigRow, right: ConfigRow) =>
          right.updatedAt.getTime() - left.updatedAt.getTime(),
      )[0];
    if (touched) {
      snapshot.updatedAt = touched.updatedAt.toISOString();
      snapshot.updatedBy = touched.updatedBy;
    }
    return snapshot;
  }

  private isKnownKey(key: string): boolean {
    return (
      key === 'chains.availability' ||
      key === 'verdict.thresholds' ||
      key === 'copy.factual'
    );
  }

  private asRecord(value: unknown): Record<string, unknown> | null {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  }

  private parseChains(value: unknown): AdminChainAvailability {
    const record = this.asRecord(value);
    const result: AdminChainAvailability = { ...DEFAULT_CHAIN_AVAILABILITY };
    if (!record) {
      return result;
    }
    for (const chain of CHAIN_ORDER) {
      const state = record[chain];
      if (state === 'open' || state === 'maintenance') {
        result[chain] = state;
      }
    }
    return result;
  }

  private parseThresholds(value: unknown): AdminVerdictThresholds {
    const record = this.asRecord(value);
    const result: AdminVerdictThresholds = { ...DEFAULT_VERDICT_THRESHOLDS };
    if (!record) {
      return result;
    }
    const intRange = (
      raw: unknown,
      min: number,
      max: number,
      fallback: number,
    ): number =>
      typeof raw === 'number' && Number.isInteger(raw) && raw >= min && raw <= max
        ? raw
        : fallback;
    const ratioRange = (raw: unknown, fallback: number): number =>
      typeof raw === 'number' &&
      Number.isFinite(raw) &&
      raw >= 0 &&
      raw <= 1
        ? raw
        : fallback;
    result.freshMaxTxCount = intRange(
      record.freshMaxTxCount,
      0,
      50,
      DEFAULT_VERDICT_THRESHOLDS.freshMaxTxCount,
    );
    result.longIdleDays = intRange(
      record.longIdleDays,
      1,
      3650,
      DEFAULT_VERDICT_THRESHOLDS.longIdleDays,
    );
    result.concentrationRatio = ratioRange(
      record.concentrationRatio,
      DEFAULT_VERDICT_THRESHOLDS.concentrationRatio,
    );
    result.unconfirmedRatio = ratioRange(
      record.unconfirmedRatio,
      DEFAULT_VERDICT_THRESHOLDS.unconfirmedRatio,
    );
    return result;
  }

  private parseCopy(value: unknown): AdminCopyConfig {
    const record = this.asRecord(value);
    const result: AdminCopyConfig = { ...DEFAULT_COPY_CONFIG };
    if (!record) {
      return result;
    }
    for (const field of Object.keys(DEFAULT_COPY_CONFIG) as Array<
      keyof AdminCopyConfig
    >) {
      const raw = record[field];
      if (typeof raw === 'string' && raw.trim() !== '') {
        result[field] = raw.trim().slice(0, 500);
      }
    }
    return result;
  }

  private normalizeValue(
    key: AdminConfigKey,
    value: unknown,
  ): AdminChainAvailability | AdminVerdictThresholds | AdminCopyConfig {
    const record = this.asRecord(value);
    if (!record) {
      throw new BadRequestException('配置内容必须是一个对象');
    }
    if (key === 'chains.availability') {
      const result: AdminChainAvailability = { ...DEFAULT_CHAIN_AVAILABILITY };
      for (const chain of CHAIN_ORDER) {
        const state = record[chain];
        if (!this.isAvailabilityState(state)) {
          throw new BadRequestException(
            `链 ${chain} 的状态只能是 open 或 maintenance`,
          );
        }
        result[chain] = state;
      }
      return result;
    }
    if (key === 'verdict.thresholds') {
      return this.parseThresholdsForWrite(record);
    }
    return this.parseCopyForWrite(record);
  }

  private isAvailabilityState(
    value: unknown,
  ): value is ChainAvailabilityState {
    return value === 'open' || value === 'maintenance';
  }

  private parseThresholdsForWrite(
    record: Record<string, unknown>,
  ): AdminVerdictThresholds {
    const readInt = (
      field: keyof AdminVerdictThresholds,
      min: number,
      max: number,
      label: string,
    ): number => {
      const raw = record[field];
      if (
        typeof raw !== 'number' ||
        !Number.isInteger(raw) ||
        raw < min ||
        raw > max
      ) {
        throw new BadRequestException(`${label}应为 ${min}–${max} 之间的整数`);
      }
      return raw;
    };
    const readRatio = (
      field: keyof AdminVerdictThresholds,
      label: string,
    ): number => {
      const raw = record[field];
      if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || raw > 1) {
        throw new BadRequestException(`${label}应为 0–1 之间的数字`);
      }
      return raw;
    };
    return {
      freshMaxTxCount: readInt('freshMaxTxCount', 0, 50, '全新地址笔数阈值'),
      longIdleDays: readInt('longIdleDays', 1, 3650, '长期沉默天数'),
      concentrationRatio: readRatio('concentrationRatio', '集中度占比'),
      unconfirmedRatio: readRatio('unconfirmedRatio', '未确认占比阈值'),
    };
  }

  private parseCopyForWrite(
    record: Record<string, unknown>,
  ): AdminCopyConfig {
    const result: AdminCopyConfig = { ...DEFAULT_COPY_CONFIG };
    for (const field of Object.keys(DEFAULT_COPY_CONFIG) as Array<
      keyof AdminCopyConfig
    >) {
      const raw = record[field];
      if (typeof raw !== 'string' || raw.trim() === '') {
        throw new BadRequestException(`文案 ${field} 不能为空`);
      }
      const text = raw.trim();
      if (text.length > 500) {
        throw new BadRequestException(`文案 ${field} 不能超过 500 字`);
      }
      result[field] = text;
    }
    return result;
  }

  private buildChangeSummary(
    key: AdminConfigKey,
    before: AdminConfigSnapshot,
    after: AdminChainAvailability | AdminVerdictThresholds | AdminCopyConfig,
  ): string {
    const beforeValue =
      key === 'chains.availability'
        ? before.chains
        : key === 'verdict.thresholds'
          ? before.thresholds
          : before.copy;
    const oldText = JSON.stringify(beforeValue);
    const newText = JSON.stringify(after);
    const summary = `修改配置 ${key}：旧值 ${oldText} → 新值 ${newText}`;
    return summary.slice(0, SUMMARY_LIMIT);
  }
}
