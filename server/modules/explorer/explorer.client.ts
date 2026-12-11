import axios, { type AxiosInstance } from 'axios';
import { Injectable } from '@nestjs/common';

import { env } from '@server/common/config/env';

import type { ExplorerUpstreamErrorKind } from './explorer.types';

/** 单源失败后的重试间隔；两次都失败才切下一个源 */
const RETRY_DELAY_MS = 300;
const MAX_ATTEMPTS_PER_SOURCE = 2;
const CACHE_MAX_ENTRIES = 500;

export class ExplorerUpstreamError extends Error {
  constructor(
    public readonly kind: ExplorerUpstreamErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'ExplorerUpstreamError';
  }
}

export interface ExplorerUpstreamResult<T> {
  data: T;
  /** 本次数据实际来自哪个节点（hostname） */
  source: string;
}

interface ExplorerSource {
  name: string;
  client: AxiosInstance;
}

interface CacheEntry {
  value: unknown;
  source: string;
  expiresAt: number;
}

type RequestKind = 'json' | 'text';

const delay = (ms: number): Promise<void> =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

const sourceNameOf = (baseUrl: string): string => {
  try {
    return new URL(baseUrl).hostname;
  } catch {
    return baseUrl;
  }
};

const buildSources = (): ExplorerSource[] => {
  const urls = [env.explorer.primaryBaseUrl, env.explorer.fallbackBaseUrl]
    .map((url: string) => url.trim())
    .filter((url: string) => url !== '');
  const seen = new Set<string>();
  const sources: ExplorerSource[] = [];
  for (const baseUrl of urls) {
    if (seen.has(baseUrl)) {
      continue;
    }
    seen.add(baseUrl);
    sources.push({
      name: sourceNameOf(baseUrl),
      client: axios.create({
        baseURL: baseUrl,
        timeout: env.explorer.timeoutMs,
        headers: { Accept: 'application/json' },
      }),
    });
  }
  return sources;
};

const toUpstreamError = (error: unknown): ExplorerUpstreamError => {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 404) {
      return new ExplorerUpstreamError('not_found', '公开节点没有这条记录（404）');
    }
    if (status === 400) {
      return new ExplorerUpstreamError(
        'bad_request',
        '公开节点不接受这个查询条件（400）',
      );
    }
    if (typeof status === 'number') {
      return new ExplorerUpstreamError('unavailable', `公开节点返回 ${status}`);
    }
    const code = error.code ?? '';
    if (code === 'ECONNABORTED' || code === 'ETIMEDOUT') {
      return new ExplorerUpstreamError('unavailable', '公开节点响应超时');
    }
    return new ExplorerUpstreamError('unavailable', '公开节点网络不可达');
  }
  return new ExplorerUpstreamError('unavailable', '公开节点请求失败');
};

/**
 * 独立的 BTC Esplora 客户端：超时、有限重试、主备切换、内存缓存与请求合并。
 * 与账单模块的 btc.service 完全分离，互不影响。
 */
@Injectable()
export class ExplorerClient {
  private readonly sources: ExplorerSource[];
  private readonly cache = new Map<string, CacheEntry>();
  private readonly inflight = new Map<
    string,
    Promise<ExplorerUpstreamResult<unknown>>
  >();

  constructor() {
    this.sources = buildSources();
  }

  get sourceNames(): string[] {
    return this.sources.map((source: ExplorerSource) => source.name);
  }

  async getJson<T>(
    path: string,
    ttlMs: number,
  ): Promise<ExplorerUpstreamResult<T>> {
    return this.withCache<T>(path, 'json', ttlMs);
  }

  async getText(
    path: string,
    ttlMs: number,
  ): Promise<ExplorerUpstreamResult<string>> {
    return this.withCache<string>(path, 'text', ttlMs);
  }

  /** 只用于节点推荐费率这类可缺省的探针：失败一律返回 null，不抛错 */
  async getOptionalJson<T>(path: string, ttlMs: number): Promise<T | null> {
    try {
      const result = await this.getJson<T>(path, ttlMs);
      return result.data;
    } catch (error: unknown) {
      if (error instanceof ExplorerUpstreamError) {
        return null;
      }
      throw error;
    }
  }

  private async withCache<T>(
    path: string,
    kind: RequestKind,
    ttlMs: number,
  ): Promise<ExplorerUpstreamResult<T>> {
    const key = `${kind}:${path}`;
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return { data: cached.value as T, source: cached.source };
    }

    const running = this.inflight.get(key);
    if (running) {
      return running as Promise<ExplorerUpstreamResult<T>>;
    }

    const task = this.fetchWithFailover<T>(path, kind)
      .then((result: ExplorerUpstreamResult<T>) => {
        this.writeCache(key, result, ttlMs);
        return result;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, task as Promise<ExplorerUpstreamResult<unknown>>);
    return task;
  }

  private async fetchWithFailover<T>(
    path: string,
    kind: RequestKind,
  ): Promise<ExplorerUpstreamResult<T>> {
    let lastError: ExplorerUpstreamError | null = null;
    for (const source of this.sources) {
      for (
        let attempt = 1;
        attempt <= MAX_ATTEMPTS_PER_SOURCE;
        attempt += 1
      ) {
        try {
          const result = await this.requestOnce<T>(source, path, kind);
          return { data: result, source: source.name };
        } catch (error: unknown) {
          const normalized = toUpstreamError(error);
          // 404 / 400 是确定的答案，换源也不会变，直接抛出
          if (
            normalized.kind === 'not_found' ||
            normalized.kind === 'bad_request'
          ) {
            throw normalized;
          }
          lastError = normalized;
          if (attempt < MAX_ATTEMPTS_PER_SOURCE) {
            await delay(RETRY_DELAY_MS);
          }
        }
      }
    }
    throw (
      lastError ??
      new ExplorerUpstreamError('unavailable', '所有公开节点都没有返回结果')
    );
  }

  private async requestOnce<T>(
    source: ExplorerSource,
    path: string,
    kind: RequestKind,
  ): Promise<T> {
    if (kind === 'text') {
      const response = await source.client.get<string>(path, {
        responseType: 'text',
        transformResponse: [(raw: string) => raw],
      });
      return String(response.data).trim() as unknown as T;
    }
    const response = await source.client.get<T>(path);
    return response.data;
  }

  private writeCache(
    key: string,
    result: ExplorerUpstreamResult<unknown>,
    ttlMs: number,
  ): void {
    if (this.cache.size >= CACHE_MAX_ENTRIES) {
      const now = Date.now();
      for (const [entryKey, entry] of this.cache) {
        if (entry.expiresAt <= now) {
          this.cache.delete(entryKey);
        }
      }
      if (this.cache.size >= CACHE_MAX_ENTRIES) {
        const oldestKey = this.cache.keys().next().value;
        if (oldestKey !== undefined) {
          this.cache.delete(oldestKey);
        }
      }
    }
    this.cache.set(key, {
      value: result.data,
      source: result.source,
      expiresAt: Date.now() + ttlMs,
    });
  }
}
