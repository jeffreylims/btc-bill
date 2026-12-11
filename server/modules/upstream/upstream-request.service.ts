import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';

import type { UpstreamSourceId } from '@shared/api.interface';

import { UpstreamContextService } from './upstream-context.service';
import { UpstreamHealthService } from './upstream-health.service';
import { UPSTREAM_SOURCES } from './upstream.sources';

/** 单次请求超时：超过即按失败处理 */
export const UPSTREAM_TIMEOUT_MS = 8_000;
/** 首次失败后按指数退避重试一次 */
const RETRY_BASE_DELAY_MS = 400;
const MAX_ATTEMPTS = 2;

export type UpstreamFailureKind =
  | 'circuit_open'
  | 'fault_injected'
  | 'timeout'
  | 'network'
  | 'status';

export class UpstreamUnavailableError extends Error {
  constructor(
    readonly sourceId: UpstreamSourceId,
    readonly kind: UpstreamFailureKind,
    readonly upstreamStatus: number | null,
    /** 给用户看的一句话，不含技术栈名与状态码 */
    readonly userMessage: string,
  ) {
    super(`${sourceId}:${kind}`);
    this.name = 'UpstreamUnavailableError';
  }
}

export interface UpstreamRequestOptions {
  sourceId: UpstreamSourceId;
  /** 相对 baseUrl 的路径，如 /address/xxx */
  path?: string;
  method?: 'GET' | 'POST';
  params?: Record<string, string | number>;
  data?: unknown;
  /** 日志里的调用语义，如 address-bill */
  label?: string;
}

export interface UpstreamResponse<T> {
  data: T;
  status: number;
  durationMs: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

@Injectable()
export class UpstreamRequestService {
  private readonly logger = new Logger('UpstreamRequest');

  constructor(
    private readonly httpService: HttpService,
    private readonly health: UpstreamHealthService,
    private readonly context: UpstreamContextService,
  ) {}

  async request<T>(options: UpstreamRequestOptions): Promise<UpstreamResponse<T>> {
    const source = UPSTREAM_SOURCES[options.sourceId];
    const userMessage = `${source.chainName}数据服务暂时不可用，请稍后重试`;
    const url = `${source.baseUrl}${options.path ?? ''}`;
    const startedAt = Date.now();
    const gate = this.health.beginRequest(options.sourceId);

    if (!gate.allowed) {
      this.context.recordCall({
        sourceId: options.sourceId,
        ok: false,
        status: null,
        durationMs: 0,
      });
      throw new UpstreamUnavailableError(
        options.sourceId,
        'circuit_open',
        null,
        userMessage,
      );
    }

    if (this.health.isFaulted(options.sourceId)) {
      const durationMs = Date.now() - startedAt;
      await this.health.recordFailure(
        options.sourceId,
        durationMs,
        '本地故障注入：模拟上游不可用',
      );
      this.context.recordCall({
        sourceId: options.sourceId,
        ok: false,
        status: 503,
        durationMs,
      });
      throw new UpstreamUnavailableError(
        options.sourceId,
        'fault_injected',
        503,
        userMessage,
      );
    }

    let lastStatus: number | null = null;
    let lastKind: UpstreamFailureKind = 'network';

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      try {
        const response = await firstValueFrom(
          this.httpService.request<T>({
            url,
            method: options.method ?? 'GET',
            params: options.params,
            data: options.data,
            timeout: UPSTREAM_TIMEOUT_MS,
          }),
        );
        const durationMs = Date.now() - startedAt;
        await this.health.recordSuccess(options.sourceId, durationMs);
        this.context.recordCall({
          sourceId: options.sourceId,
          ok: true,
          status: response.status,
          durationMs,
        });
        return {
          data: response.data,
          status: response.status,
          durationMs,
        };
      } catch (error) {
        lastStatus = isAxiosError(error)
          ? (error.response?.status ?? null)
          : null;
        if (lastStatus !== null) {
          await this.health.recordUpstreamStatus(options.sourceId, lastStatus);
        }
        lastKind = isAxiosError(error)
          ? error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
            ? 'timeout'
            : lastStatus === null
              ? 'network'
              : 'status'
          : 'network';

        const retryable =
          lastStatus === null ||
          lastStatus === 429 ||
          (lastStatus >= 500 && lastStatus <= 599);
        if (retryable && attempt < MAX_ATTEMPTS - 1) {
          const delayMs = RETRY_BASE_DELAY_MS * 2 ** attempt;
          this.logger.warn(
            JSON.stringify({
              event: 'upstream.retry',
              sourceId: options.sourceId,
              sourceName: source.name,
              label: options.label ?? null,
              attempt: attempt + 1,
              delayMs,
              kind: lastKind,
              upstreamStatus: lastStatus,
            }),
          );
          await sleep(delayMs);
          continue;
        }
        break;
      }
    }

    const durationMs = Date.now() - startedAt;
    await this.health.recordFailure(
      options.sourceId,
      durationMs,
      `${lastKind}${lastStatus === null ? '' : ` ${lastStatus}`}`,
    );
    this.context.recordCall({
      sourceId: options.sourceId,
      ok: false,
      status: lastStatus,
      durationMs,
    });
    throw new UpstreamUnavailableError(
      options.sourceId,
      lastKind,
      lastStatus,
      userMessage,
    );
  }
}
