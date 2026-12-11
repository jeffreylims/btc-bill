import { Injectable, Logger } from '@nestjs/common';

import { env } from '@server/common/config/env';
import type {
  MonitorAlertKind,
  MonitorAlertReason,
  MonitorChannelStatus,
  MonitorSourceMetric,
} from '@shared/api.interface';
import { MONITOR_ALERT_REASON_LABELS } from '@shared/api.interface';

import { sendSmtpMail } from './smtp-client';

const WECHAT_TIMEOUT_MS = 8_000;

export interface AlertMessage {
  kind: MonitorAlertKind;
  source: MonitorSourceMetric;
  reasons: MonitorAlertReason[];
  at: Date;
}

const percent = (value: number | null): string =>
  value === null ? '—' : `${(value * 100).toFixed(1)}%`;

const latency = (value: number | null): string =>
  value === null ? '—' : `${Math.round(value)}ms`;

const shanghaiTime = (at: Date): string =>
  new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(at);

export const buildAlertTitle = (message: AlertMessage): string => {
  const action = message.kind === 'triggered' ? '告警' : '恢复';
  return `[${action}] ${message.source.sourceName}`;
};

export const buildAlertText = (message: AlertMessage): string => {
  const { source, reasons, kind, at } = message;
  const thresholds = env.monitoring;
  const head =
    kind === 'triggered'
      ? `${source.chainName} ${source.sourceName} 指标异常`
      : `${source.chainName} ${source.sourceName} 指标恢复`;
  const lines = [
    head,
    `窗口：最近 ${thresholds.windowMinutes} 分钟，样本 ${source.sampleCount} 个`,
    `成功率：${percent(source.successRate)}（阈值 ≥${percent(thresholds.successRateMin)}）`,
    `P95 耗时：${latency(source.p95LatencyMs)}（阈值 ≤${thresholds.p95LatencyMaxMs}ms）`,
    `熔断状态：${source.circuitState}（累计打开 ${source.circuitOpenCount} 次）`,
    `上游 429：${source.upstream429Count} 次；本站限流 429：${
      source.site429Count === null ? '—' : `${source.site429Count} 次`
    }`,
  ];
  if (kind === 'triggered') {
    lines.splice(
      1,
      0,
      `命中条件：${reasons
        .map((reason) => MONITOR_ALERT_REASON_LABELS[reason])
        .join('、')}`,
    );
  }
  if (source.lastErrorText) {
    lines.push(`最近错误：${source.lastErrorText}`);
  }
  lines.push(`时间：${shanghaiTime(at)}（Asia/Shanghai）`);
  return lines.join('\n');
};

@Injectable()
export class AlertNotifierService {
  private readonly logger = new Logger('AlertNotifier');
  private readonly deliveries: {
    wechat: MonitorChannelStatus['lastDelivery'];
    smtp: MonitorChannelStatus['lastDelivery'];
  } = { wechat: null, smtp: null };

  channelStatus(): { wechat: MonitorChannelStatus; smtp: MonitorChannelStatus } {
    return {
      wechat: {
        configured: env.monitoring.wechatWebhookUrl !== '',
        lastDelivery: this.deliveries.wechat,
      },
      smtp: {
        configured: env.monitoring.smtp !== null,
        lastDelivery: this.deliveries.smtp,
      },
    };
  }

  /**
   * 推送一条告警：通道未配置就跳过，任何失败只记日志，绝不向上抛，
   * 保证调用方（评估循环 / 主流程）不被通知失败拖住。
   */
  async deliver(message: AlertMessage): Promise<string> {
    const title = buildAlertTitle(message);
    const text = buildAlertText(message);
    const results = await Promise.all([
      this.sendWechat(title, text, message.kind),
      this.sendMail(title, text),
    ]);
    return results.join(' ');
  }

  private async sendWechat(
    title: string,
    text: string,
    kind: MonitorAlertKind,
  ): Promise<string> {
    const url = env.monitoring.wechatWebhookUrl;
    if (!url) {
      return 'wechat:skipped';
    }
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          msgtype: 'markdown',
          markdown: {
            content: [
              `**${title}**`,
              '',
              text,
              '',
              kind === 'triggered' ? '> 请检查上游数据源与熔断状态' : '> 已自动恢复',
            ].join('\n'),
          },
        }),
        signal: AbortSignal.timeout(WECHAT_TIMEOUT_MS),
      });
      const body = (await response.json().catch(() => null)) as {
        errcode?: number;
        errmsg?: string;
      } | null;
      if (!response.ok || (body && body.errcode !== 0)) {
        throw new Error(
          `HTTP ${response.status} errcode=${body?.errcode ?? 'unknown'} ${body?.errmsg ?? ''}`.trim(),
        );
      }
      this.deliveries.wechat = {
        at: new Date().toISOString(),
        ok: true,
        detail: 'ok',
      };
      return 'wechat:ok';
    } catch (error: unknown) {
      const detail = error instanceof Error ? error.message : String(error);
      this.deliveries.wechat = {
        at: new Date().toISOString(),
        ok: false,
        detail: detail.slice(0, 200),
      };
      this.logger.warn(
        JSON.stringify({ event: 'alert.wechat_failed', error: detail.slice(0, 200) }),
      );
      return 'wechat:failed';
    }
  }

  private async sendMail(title: string, text: string): Promise<string> {
    const smtp = env.monitoring.smtp;
    if (!smtp) {
      return 'smtp:skipped';
    }
    try {
      await sendSmtpMail(smtp, title, text);
      this.deliveries.smtp = {
        at: new Date().toISOString(),
        ok: true,
        detail: 'ok',
      };
      return 'smtp:ok';
    } catch (error: unknown) {
      const detail = error instanceof Error ? error.message : String(error);
      this.deliveries.smtp = {
        at: new Date().toISOString(),
        ok: false,
        detail: detail.slice(0, 200),
      };
      this.logger.warn(
        JSON.stringify({ event: 'alert.smtp_failed', error: detail.slice(0, 200) }),
      );
      return 'smtp:failed';
    }
  }
}
