import { Injectable } from '@nestjs/common';

import { env } from '@server/common/config/env';
import {
  COUNTER_TOTAL_KEY,
  CounterNamespace,
  CounterService,
} from '@server/common/counter/counter.service';
import { UpstreamHealthService } from '@server/modules/upstream/upstream-health.service';
import type { SourceWindowMetrics } from '@server/modules/upstream/upstream-health.service';
import { UPSTREAM_SOURCE_LIST } from '@server/modules/upstream/upstream.sources';
import type {
  MonitorAlertReason,
  MonitorSourceMetric,
  MonitorThresholds,
  UpstreamSourceId,
} from '@shared/api.interface';

/** 本站限流发生在选源之前，按链计数；只挂在该链主源上，避免一笔算两次 */
const SITE_429_OWNER_CHAIN: Record<UpstreamSourceId, string | null> = {
  'btc-primary': 'btc',
  'btc-backup': null,
  eth: 'eth',
  bsc: 'bsc',
  tron: 'tron',
  sol: 'sol',
  gram: 'gram',
  'tron-token': null,
  'sol-token': null,
  'gram-token': null,
};

export interface CollectedMetrics {
  generatedAt: string;
  thresholds: MonitorThresholds;
  channels: { wechatConfigured: boolean; smtpConfigured: boolean };
  siteRateLimit: { total: number; byChain: Record<string, number> };
  loginLockout: number;
  sources: MonitorSourceMetric[];
}

@Injectable()
export class MonitoringMetricsService {
  constructor(
    private readonly health: UpstreamHealthService,
    private readonly counters: CounterService,
  ) {}

  windowMs(): number {
    return env.monitoring.windowMinutes * 60_000;
  }

  thresholds(): MonitorThresholds {
    return {
      windowMinutes: env.monitoring.windowMinutes,
      minSamples: env.monitoring.minSamples,
      successRateMin: env.monitoring.successRateMin,
      p95LatencyMaxMs: env.monitoring.p95LatencyMaxMs,
    };
  }

  /** 原始指标：不含告警态，供告警评估与只读接口共用 */
  async collect(): Promise<CollectedMetrics> {
    const windowMs = this.windowMs();
    const metrics = await this.health.windowMetrics(windowMs);
    const grouped = await this.counters.countGrouped(
      CounterNamespace.Site429,
      windowMs,
    );
    const siteByChain: Record<string, number> = {};
    for (const [chain, hits] of Object.entries(grouped)) {
      if (chain !== COUNTER_TOTAL_KEY) {
        siteByChain[chain] = hits;
      }
    }
    const sources: MonitorSourceMetric[] = metrics.map(
      (item: SourceWindowMetrics) => {
        const def = UPSTREAM_SOURCE_LIST.find(
          (source) => source.id === item.sourceId,
        );
        const chain = SITE_429_OWNER_CHAIN[item.sourceId];
        return {
          sourceId: item.sourceId,
          sourceName: def?.name ?? item.sourceId,
          chainName: def?.chainName ?? '',
          sampleCount: item.sampleCount,
          successCount: item.successCount,
          successRate: item.successRate,
          p95LatencyMs: item.p95LatencyMs,
          upstream429Count: item.upstream429Count,
          site429Count: chain ? (siteByChain[chain] ?? 0) : null,
          circuitState: item.circuitState,
          circuitOpenCount: item.circuitOpenCount,
          consecutiveFailures: item.consecutiveFailures,
          lastErrorText: item.lastErrorText,
          alerting: false,
          alertReasons: [],
        };
      },
    );

    const [siteTotal, loginLockout] = await Promise.all([
      this.counters.count(
        CounterNamespace.Site429,
        COUNTER_TOTAL_KEY,
        windowMs,
      ),
      this.counters.count(
        CounterNamespace.LoginLockout,
        COUNTER_TOTAL_KEY,
        windowMs,
      ),
    ]);

    return {
      generatedAt: new Date().toISOString(),
      thresholds: this.thresholds(),
      channels: {
        wechatConfigured: env.monitoring.wechatWebhookUrl !== '',
        smtpConfigured: env.monitoring.smtp !== null,
      },
      siteRateLimit: {
        total: siteTotal,
        byChain: siteByChain,
      },
      loginLockout,
      sources,
    };
  }

  /** 单源命中的告警条件；样本不足时只看熔断，避免 1 次失败就报成功率 */
  evaluateReasons(item: MonitorSourceMetric): MonitorAlertReason[] {
    const thresholds = this.thresholds();
    const reasons: MonitorAlertReason[] = [];
    if (item.circuitState === 'open') {
      reasons.push('circuit_open');
    }
    if (item.sampleCount >= thresholds.minSamples) {
      if (
        item.successRate !== null &&
        item.successRate < thresholds.successRateMin
      ) {
        reasons.push('success_rate');
      }
      if (
        item.p95LatencyMs !== null &&
        item.p95LatencyMs > thresholds.p95LatencyMaxMs
      ) {
        reasons.push('p95_latency');
      }
    }
    return reasons;
  }
}
