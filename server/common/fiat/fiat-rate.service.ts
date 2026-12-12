import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

/** 成功汇率缓存时长：1 分钟 */
const SUCCESS_TTL_MS = 60_000;
/** 失败结果缓存时长：30 秒，避免上游抖动时反复打外网 */
const FAILURE_TTL_MS = 30_000;
/** 单次请求超时 */
const TIMEOUT_MS = 4_000;

const FX_URL =
  process.env.FIAT_FX_URL?.trim() || 'https://open.er-api.com/v6/latest/USD';

interface UsdCnyResponse {
  result?: string;
  rates?: {
    CNY?: number;
  };
}

interface CachedRate {
  expiresAt: number;
  rate: number | null;
}

/**
 * 共享 USD/CNY 汇率服务。
 * 只负责取美元兑人民币的参考汇率，供主币与代币折人民币估值复用；
 * 取不到时返回 null，调用方应把人民币估值留空，不编造汇率。
 */
@Injectable()
export class FiatRateService {
  private readonly logger = new Logger(FiatRateService.name);
  private cache: CachedRate | null = null;
  private inFlight: Promise<number | null> | null = null;

  constructor(private readonly http: HttpService) {}

  /** 取 USD/CNY 参考汇率；上游不可用时返回 null */
  async getUsdCnyRate(): Promise<number | null> {
    const now = Date.now();
    if (this.cache && this.cache.expiresAt > now) {
      return this.cache.rate;
    }
    if (this.inFlight) {
      return this.inFlight;
    }

    this.inFlight = this.fetch()
      .then((rate: number | null) => {
        this.cache = {
          rate,
          expiresAt:
            Date.now() + (rate === null ? FAILURE_TTL_MS : SUCCESS_TTL_MS),
        };
        return rate;
      })
      .finally(() => {
        this.inFlight = null;
      });

    return this.inFlight;
  }

  private async fetch(): Promise<number | null> {
    try {
      const { data } = await firstValueFrom(
        this.http.get<UsdCnyResponse>(FX_URL, { timeout: TIMEOUT_MS }),
      );
      const rate = Number(data?.rates?.CNY);
      if (data?.result !== 'success' || !Number.isFinite(rate) || rate <= 0) {
        throw new Error('汇率返回内容不完整');
      }
      return rate;
    } catch (error: unknown) {
      this.logger.warn(
        `USD/CNY 汇率获取失败，本次隐藏人民币估值：${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
  }
}
