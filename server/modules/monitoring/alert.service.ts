import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';

import { env } from '@server/common/config/env';
import { AdminAuditService } from '@server/modules/admin-audit/admin-audit.service';
import type {
  MonitorAlertEvent,
  MonitorAlertReason,
  MonitorSourceMetric,
} from '@shared/api.interface';

import { AlertNotifierService } from './alert-notifier.service';
import type { AlertMessage } from './alert-notifier.service';
import { MonitoringMetricsService } from './monitoring-metrics.service';

const RECENT_ALERT_LIMIT = 20;

interface SourceAlertState {
  alerting: boolean;
  reasons: MonitorAlertReason[];
  since: string | null;
}

/**
 * 告警评估：按固定周期对窗口指标做阈值判定，状态翻转才推送。
 * 全程异步、失败只记日志，不与账单请求路径耦合。
 */
@Injectable()
export class AlertService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('AlertService');
  private readonly states = new Map<string, SourceAlertState>();
  private readonly recent: MonitorAlertEvent[] = [];
  private timer: NodeJS.Timeout | null = null;
  private evaluating = false;

  constructor(
    private readonly metrics: MonitoringMetricsService,
    private readonly notifier: AlertNotifierService,
    private readonly audit: AdminAuditService,
  ) {}

  onModuleInit(): void {
    if (!env.monitoring.enabled) {
      this.logger.log(
        JSON.stringify({ event: 'alert.disabled', reason: 'MONITOR_ALERT_ENABLED=false' }),
      );
      return;
    }
    const intervalMs = env.monitoring.evalIntervalSeconds * 1_000;
    this.timer = setInterval(() => {
      void this.runOnce();
    }, intervalMs);
    // 定时器不拖住进程退出
    this.timer.unref();
    this.logger.log(
      JSON.stringify({
        event: 'alert.scheduler_started',
        intervalSeconds: env.monitoring.evalIntervalSeconds,
        windowMinutes: env.monitoring.windowMinutes,
        minSamples: env.monitoring.minSamples,
        successRateMin: env.monitoring.successRateMin,
        p95LatencyMaxMs: env.monitoring.p95LatencyMaxMs,
        wechatConfigured: env.monitoring.wechatWebhookUrl !== '',
        smtpConfigured: env.monitoring.smtp !== null,
      }),
    );
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  recentAlerts(): MonitorAlertEvent[] {
    return [...this.recent];
  }

  /** 给单源指标补上当前告警态，供只读接口展示 */
  decorate(sources: MonitorSourceMetric[]): MonitorSourceMetric[] {
    return sources.map((item) => {
      const state = this.states.get(item.sourceId);
      return {
        ...item,
        alerting: state?.alerting === true,
        alertReasons: state?.reasons ?? [],
      };
    });
  }

  /** 评估一轮，返回本轮发生的状态翻转 */
  async runOnce(): Promise<MonitorAlertEvent[]> {
    if (this.evaluating) {
      return [];
    }
    this.evaluating = true;
    try {
      const collected = await this.metrics.collect();
      const events: MonitorAlertEvent[] = [];
      for (const source of collected.sources) {
        const reasons = this.metrics.evaluateReasons(source);
        const event = this.applyState(source, reasons);
        if (!event) {
          continue;
        }
        const message: AlertMessage = {
          kind: event.kind,
          source,
          reasons: event.reasons,
          at: new Date(event.at),
        };
        this.pushRecent({
          ...event,
          sourceName: source.sourceName,
          summary: event.kind === 'triggered'
            ? `${source.sourceName} 指标异常`
            : `${source.sourceName} 指标恢复`,
          delivery: '',
        });
        events.push(event);
        this.logEvent(event, source);
        // 通知与审计都不阻塞评估循环的下一轮
        void this.dispatch(message, event);
      }
      return events;
    } catch (error: unknown) {
      this.logger.error(
        '告警评估失败',
        error instanceof Error ? error.stack : String(error),
      );
      return [];
    } finally {
      this.evaluating = false;
    }
  }

  /**
   * 恢复必须以「窗口里确有成功样本」为依据：窗口内 0 次成功（含样本已过期、
   * 只剩失败）时保持原状态，既不重复推送，也不假报恢复。
   */
  private hasRecoveryEvidence(source: MonitorSourceMetric): boolean {
    if (source.sampleCount === 0) {
      return false;
    }
    return source.successCount > 0;
  }

  /** 状态翻转判定：只在 ok → alerting / alerting → ok 时产出事件 */
  private applyState(
    source: MonitorSourceMetric,
    reasons: MonitorAlertReason[],
  ): MonitorAlertEvent | null {
    const previous = this.states.get(source.sourceId);
    const wasAlerting = previous?.alerting === true;
    if (wasAlerting && reasons.length === 0 && !this.hasRecoveryEvidence(source)) {
      return null;
    }
    const alerting = reasons.length > 0;
    const at = new Date().toISOString();
    this.states.set(source.sourceId, {
      alerting,
      reasons,
      since: alerting ? (wasAlerting ? previous?.since ?? at : at) : null,
    });
    if (alerting === wasAlerting) {
      return null;
    }
    return {
      kind: alerting ? 'triggered' : 'recovered',
      sourceId: source.sourceId,
      sourceName: source.sourceName,
      reasons: alerting ? reasons : previous?.reasons ?? [],
      summary: '',
      at,
      delivery: '',
    };
  }

  private logEvent(event: MonitorAlertEvent, source: MonitorSourceMetric): void {
    const payload = {
      event: `alert.${event.kind}`,
      sourceId: source.sourceId,
      sourceName: source.sourceName,
      chainName: source.chainName,
      reasons: event.reasons,
      windowMinutes: env.monitoring.windowMinutes,
      sampleCount: source.sampleCount,
      successRate: source.successRate,
      p95LatencyMs: source.p95LatencyMs,
      circuitState: source.circuitState,
      circuitOpenCount: source.circuitOpenCount,
      upstream429Count: source.upstream429Count,
      site429Count: source.site429Count,
      at: event.at,
    };
    if (event.kind === 'triggered') {
      this.logger.warn(JSON.stringify(payload));
    } else {
      this.logger.log(JSON.stringify(payload));
    }
  }

  private async dispatch(
    message: AlertMessage,
    event: MonitorAlertEvent,
  ): Promise<void> {
    let delivery = '';
    try {
      delivery = await this.notifier.deliver(message);
    } catch (error: unknown) {
      delivery = 'notify:failed';
      this.logger.warn(
        JSON.stringify({
          event: 'alert.notify_failed',
          kind: event.kind,
          sourceId: event.sourceId,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
    }
    const index = this.recent.findIndex(
      (item) => item.at === event.at && item.sourceId === event.sourceId,
    );
    if (index >= 0) {
      const current = this.recent[index];
      if (current) {
        this.recent[index] = { ...current, delivery };
      }
    }
    try {
      await this.audit.record({
        action: event.kind === 'triggered' ? 'alert_triggered' : 'alert_recovered',
        actor: 'monitor',
        ipMasked: '-',
        summary: [
          event.kind === 'triggered' ? '监控告警触发' : '监控告警恢复',
          event.sourceName,
          event.reasons.join(','),
          `window=${env.monitoring.windowMinutes}m`,
          `successRate=${message.source.successRate ?? 'na'}`,
          `p95=${message.source.p95LatencyMs ?? 'na'}ms`,
          `circuit=${message.source.circuitState}`,
          `delivery=${delivery}`,
        ].join(' '),
      });
    } catch (error: unknown) {
      this.logger.warn(
        JSON.stringify({
          event: 'alert.audit_failed',
          error: error instanceof Error ? error.message : String(error),
        }),
      );
    }
  }

  private pushRecent(event: MonitorAlertEvent): void {
    this.recent.unshift(event);
    if (this.recent.length > RECENT_ALERT_LIMIT) {
      this.recent.length = RECENT_ALERT_LIMIT;
    }
  }
}
