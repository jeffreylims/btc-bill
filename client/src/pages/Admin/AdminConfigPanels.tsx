import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';

import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { Label } from '@client/src/components/ui/label';
import { Textarea } from '@client/src/components/ui/textarea';
import { getAdminErrorMessage } from '@client/src/api/admin';
import { useUpdateAdminConfig } from '@client/src/hooks/useAdmin';
import {
  CHAIN_AVAILABILITY_LABELS,
  CHAIN_AVAILABILITY_STATES,
  type AdminChainAvailability,
  type AdminCopyConfig,
  type AdminVerdictThresholds,
  type ChainAvailabilityState,
} from '@shared/api.interface';

interface ConfigSectionProps {
  title: string;
  description: string;
  children: ReactNode;
  error: string | null;
  isSaving: boolean;
  onSave: () => void;
}

const ConfigSection = ({
  title,
  description,
  children,
  error,
  isSaving,
  onSave,
}: ConfigSectionProps) => (
  <section className="sheet" aria-label={title}>
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4 md:px-6">
      <div className="space-y-1">
        <h2 className="font-display text-[16px] font-semibold tracking-tight">
          {title}
        </h2>
        <p className="text-[12px] leading-5 text-muted-foreground">
          {description}
        </p>
      </div>
      <Button
        type="button"
        className="h-9 rounded-[4px] text-[13px] font-medium"
        onClick={onSave}
        disabled={isSaving}
      >
        {isSaving ? '保存中…' : '保存'}
      </Button>
    </header>

    <div className="px-5 py-5 md:px-6">{children}</div>

    {error ? (
      <div
        role="alert"
        className="border-t border-primary/30 bg-primary/5 px-5 py-2.5 text-[12px] leading-5 text-primary md:px-6"
      >
        {error}
      </div>
    ) : null}
  </section>
);

type ChainKey = keyof AdminChainAvailability;

const CHAIN_ROWS: { key: ChainKey; label: string }[] = [
  { key: 'btc', label: '比特币' },
  { key: 'eth', label: '以太坊' },
  { key: 'tron', label: '波场' },
  { key: 'sol', label: 'Solana' },
  { key: 'gram', label: 'Gram' },
  { key: 'bsc', label: '币安链' },
];

interface ChainAvailabilityPanelProps {
  initial: AdminChainAvailability;
}

export const ChainAvailabilityPanel = ({
  initial,
}: ChainAvailabilityPanelProps) => {
  const [chains, setChains] = useState<AdminChainAvailability>(initial);
  const [error, setError] = useState<string | null>(null);
  const mutation = useUpdateAdminConfig();

  const handleSelect = (key: ChainKey, state: ChainAvailabilityState) => {
    setChains((prev: AdminChainAvailability) => ({
      ...prev,
      [key]: state,
    }));
  };

  const handleSave = () => {
    setError(null);
    mutation.mutate(
      { key: 'chains.availability', body: { value: chains } },
      {
        onSuccess: () => {
          toast.success('配置已保存，前台立即生效');
        },
        onError: (mutationError: unknown) => {
          setError(
            getAdminErrorMessage(mutationError, '保存失败，请重试'),
          );
        },
      },
    );
  };

  return (
    <ConfigSection
      title="链开关"
      description="关闭某条链后，前台提交该链地址会直接收到「维护中」提示，不再发起链上解析。"
      error={error}
      isSaving={mutation.isPending}
      onSave={handleSave}
    >
      <ul className="divide-y divide-border">
        {CHAIN_ROWS.map((row) => (
          <li
            key={row.key}
            className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
          >
            <span className="text-[13px] font-medium">{row.label}</span>
            <div
              className="flex items-center gap-1.5"
              role="group"
              aria-label={`${row.label} 可用状态`}
            >
              {CHAIN_AVAILABILITY_STATES.map(
                (state: ChainAvailabilityState) => {
                  const isActive = chains[row.key] === state;
                  return (
                    <Button
                      key={state}
                      type="button"
                      size="sm"
                      variant={isActive ? 'default' : 'outline'}
                      aria-pressed={isActive}
                      className="h-8 rounded-[4px] px-3 text-[12px]"
                      onClick={() => handleSelect(row.key, state)}
                    >
                      {CHAIN_AVAILABILITY_LABELS[state]}
                    </Button>
                  );
                },
              )}
            </div>
          </li>
        ))}
      </ul>
    </ConfigSection>
  );
};

interface ThresholdDraft {
  freshMaxTxCount: string;
  longIdleDays: string;
  concentrationRatio: string;
  unconfirmedRatio: string;
}

const THRESHOLD_FIELDS: {
  key: keyof ThresholdDraft;
  label: string;
  hint: string;
  step: string;
  min: string;
}[] = [
  {
    key: 'freshMaxTxCount',
    label: '全新地址笔数上限',
    hint: '可见交易笔数不超过该值时，结论按「全新地址」处理。',
    step: '1',
    min: '0',
  },
  {
    key: 'longIdleDays',
    label: '长期沉默天数',
    hint: '最近一笔交易距今超过该天数时，结论按「长期沉默」处理。',
    step: '1',
    min: '1',
  },
  {
    key: 'concentrationRatio',
    label: '集中转入占比阈值',
    hint: '最大单笔转入占总收入达到该占比时，结论按「集中转入」处理（0–1）。',
    step: '0.01',
    min: '0',
  },
  {
    key: 'unconfirmedRatio',
    label: '未确认占比提示阈值',
    hint: '未确认笔数占总笔数达到该占比时，在结论里提示未确认情况（0–1）。',
    step: '0.01',
    min: '0',
  },
];

interface ThresholdBuildResult {
  ok: boolean;
  message?: string;
  value?: AdminVerdictThresholds;
}

function buildThresholds(draft: ThresholdDraft): ThresholdBuildResult {
  const freshMaxTxCount = Number(draft.freshMaxTxCount);
  const longIdleDays = Number(draft.longIdleDays);
  const concentrationRatio = Number(draft.concentrationRatio);
  const unconfirmedRatio = Number(draft.unconfirmedRatio);

  if (!Number.isInteger(freshMaxTxCount) || freshMaxTxCount < 0) {
    return {
      ok: false,
      message: '全新地址笔数上限需要是不小于 0 的整数',
    };
  }
  if (!Number.isInteger(longIdleDays) || longIdleDays < 1) {
    return {
      ok: false,
      message: '长期沉默天数需要是不小于 1 的整数',
    };
  }
  if (
    !Number.isFinite(concentrationRatio) ||
    concentrationRatio < 0 ||
    concentrationRatio > 1
  ) {
    return {
      ok: false,
      message: '集中转入占比阈值需要是 0 到 1 之间的小数',
    };
  }
  if (
    !Number.isFinite(unconfirmedRatio) ||
    unconfirmedRatio < 0 ||
    unconfirmedRatio > 1
  ) {
    return {
      ok: false,
      message: '未确认占比提示阈值需要是 0 到 1 之间的小数',
    };
  }

  return {
    ok: true,
    value: {
      freshMaxTxCount,
      longIdleDays,
      concentrationRatio,
      unconfirmedRatio,
    },
  };
}

interface ThresholdsPanelProps {
  initial: AdminVerdictThresholds;
}

export const ThresholdsPanel = ({ initial }: ThresholdsPanelProps) => {
  const [draft, setDraft] = useState<ThresholdDraft>({
    freshMaxTxCount: String(initial.freshMaxTxCount),
    longIdleDays: String(initial.longIdleDays),
    concentrationRatio: String(initial.concentrationRatio),
    unconfirmedRatio: String(initial.unconfirmedRatio),
  });
  const [error, setError] = useState<string | null>(null);
  const mutation = useUpdateAdminConfig();

  const handleChange = (key: keyof ThresholdDraft, value: string) => {
    setDraft((prev: ThresholdDraft) => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    setError(null);
    const result = buildThresholds(draft);
    if (result.ok === false || !result.value) {
      setError(result.message ?? '阈值填写不合法');
      return;
    }
    mutation.mutate(
      { key: 'verdict.thresholds', body: { value: result.value } },
      {
        onSuccess: () => {
          toast.success('配置已保存，前台立即生效');
        },
        onError: (mutationError: unknown) => {
          setError(
            getAdminErrorMessage(mutationError, '保存失败，请重试'),
          );
        },
      },
    );
  };

  return (
    <ConfigSection
      title="口径阈值"
      description="结论卡按这些阈值判断行为特征，保存后前台下一次查询即按新阈值计算。"
      error={error}
      isSaving={mutation.isPending}
      onSave={handleSave}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        {THRESHOLD_FIELDS.map((field) => {
          const inputId = `threshold-${field.key}`;
          return (
            <div key={field.key} className="space-y-1.5">
              <Label
                htmlFor={inputId}
                className="text-[12px] font-medium text-foreground"
              >
                {field.label}
              </Label>
              <Input
                id={inputId}
                type="number"
                inputMode="decimal"
                step={field.step}
                min={field.min}
                className="tnum h-10 rounded-[4px] text-[13px]"
                value={draft[field.key]}
                onChange={(event) =>
                  handleChange(field.key, event.target.value)
                }
              />
              <p className="text-[11px] leading-5 text-muted-foreground">
                {field.hint}
              </p>
            </div>
          );
        })}
      </div>
    </ConfigSection>
  );
};

const COPY_FIELDS: {
  key: keyof AdminCopyConfig;
  label: string;
  hint: string;
}[] = [
  {
    key: 'disclaimer',
    label: '免责说明',
    hint: '账单页结论区下方的固定说明句。',
  },
  {
    key: 'conclusionScopeLine',
    label: '结论卡副说明',
    hint: '结论卡里说明统计范围的短句。',
  },
  {
    key: 'scopeNote',
    label: '账单口径说明',
    hint: '账单末尾对统计口径与数据范围的说明。',
  },
  {
    key: 'unknownHeadline',
    label: '未知结论 headline',
    hint: '数据不足、无法给出结论时显示的那句话。',
  },
  {
    key: 'failureReasonUnavailable',
    label: '接口不提供文案',
    hint: '上游接口没有返回失败原因时用来占位的文案。',
  },
];

interface CopyPanelProps {
  initial: AdminCopyConfig;
}

export const CopyPanel = ({ initial }: CopyPanelProps) => {
  const [copy, setCopy] = useState<AdminCopyConfig>(initial);
  const [error, setError] = useState<string | null>(null);
  const mutation = useUpdateAdminConfig();

  const handleChange = (key: keyof AdminCopyConfig, value: string) => {
    setCopy((prev: AdminCopyConfig) => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    setError(null);
    mutation.mutate(
      { key: 'copy.factual', body: { value: copy } },
      {
        onSuccess: () => {
          toast.success('配置已保存，前台立即生效');
        },
        onError: (mutationError: unknown) => {
          setError(
            getAdminErrorMessage(mutationError, '保存失败，请重试'),
          );
        },
      },
    );
  };

  return (
    <ConfigSection
      title="文案模板"
      description="前台账单页使用的固定文案，改写后不影响业务口径，只改变展示措辞。"
      error={error}
      isSaving={mutation.isPending}
      onSave={handleSave}
    >
      <div className="space-y-5">
        {COPY_FIELDS.map((field) => {
          const inputId = `copy-${field.key}`;
          return (
            <div key={field.key} className="space-y-1.5">
              <Label
                htmlFor={inputId}
                className="text-[12px] font-medium text-foreground"
              >
                {field.label}
              </Label>
              <Textarea
                id={inputId}
                rows={3}
                className="min-h-20 rounded-[4px] text-[13px] leading-6"
                value={copy[field.key]}
                onChange={(event) =>
                  handleChange(field.key, event.target.value)
                }
              />
              <p className="text-[11px] leading-5 text-muted-foreground">
                {field.hint}
              </p>
            </div>
          );
        })}
      </div>
    </ConfigSection>
  );
};
