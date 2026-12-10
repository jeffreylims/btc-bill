import type { AddressVerdict } from '@shared/api.interface';
import {
  isVerdictKind,
  isVerdictLevel,
} from '@shared/api.interface';

const UNKNOWN_REASONS: string[] = [
  '接口没返回完整交易记录',
  '无法基于现有数据判断',
  '稍后刷新或换地址再试',
];

export const createUnknownVerdict = (): AddressVerdict => ({
  verdict: 'unknown',
  level: 'unknown',
  headline: '记录不足，暂时判断不了这个地址',
  reasons: [...UNKNOWN_REASONS],
  confidence: 0,
});

export function normalizeVerdict(
  value: AddressVerdict | null | undefined,
): AddressVerdict {
  if (
    !value ||
    !isVerdictKind(value.verdict) ||
    !isVerdictLevel(value.level) ||
    typeof value.headline !== 'string' ||
    value.headline.trim() === '' ||
    typeof value.confidence !== 'number' ||
    !Number.isFinite(value.confidence) ||
    value.confidence < 0 ||
    value.confidence > 1 ||
    !Array.isArray(value.reasons)
  ) {
    return createUnknownVerdict();
  }

  const reasons = value.reasons
    .filter(
      (reason: string): boolean =>
        typeof reason === 'string' && reason.trim() !== '',
    )
    .slice(0, 3);
  if (reasons.length === 0) {
    return createUnknownVerdict();
  }

  return {
    verdict: value.verdict,
    level: value.level,
    headline: value.headline.trim(),
    reasons,
    confidence: value.confidence,
  };
}

