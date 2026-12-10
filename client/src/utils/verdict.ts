import type { AddressVerdict } from '@shared/api.interface';
import { isVerdictKind } from '@shared/api.interface';

const UNKNOWN_REASONS: string[] = [
  '接口未返回完整交易记录',
  '缺少可核对的笔数、方向或金额',
  '缺字段时不做行为归类',
];

const DATA_COMPLETENESS_PATTERN = /^(字段齐全|缺 \d+ 项字段)$/;

export const createUnknownVerdict = (): AddressVerdict => ({
  verdict: 'unknown',
  headline: '暂无可核对的交易记录',
  reasons: [...UNKNOWN_REASONS],
  dataCompleteness: '缺 1 项字段',
});

export function normalizeVerdict(
  value: AddressVerdict | null | undefined,
): AddressVerdict {
  if (
    !value ||
    !isVerdictKind(value.verdict) ||
    typeof value.headline !== 'string' ||
    value.headline.trim() === '' ||
    typeof value.dataCompleteness !== 'string' ||
    !DATA_COMPLETENESS_PATTERN.test(value.dataCompleteness.trim()) ||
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
    headline: value.headline.trim(),
    reasons,
    dataCompleteness: value.dataCompleteness.trim(),
  };
}
