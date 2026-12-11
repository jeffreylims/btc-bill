import { useState } from 'react';
import { AlertTriangle, Copy, KeyRound, Plus } from 'lucide-react';
import { toast } from 'sonner';
import {
  Table,
  type TableColumnsType,
} from '@client/src/components/ui/antd-table';

import { Button } from '@client/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import { Input } from '@client/src/components/ui/input';
import { Label } from '@client/src/components/ui/label';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getAdminErrorMessage } from '@client/src/api/admin';
import {
  useAdminApiKeys,
  useCreateAdminApiKey,
  useRevokeAdminApiKey,
} from '@client/src/hooks/useAdmin';
import { formatGeneratedAt } from '@client/src/utils/btc';
import type {
  AdminApiKeySummary,
  AdminCreateApiKeyResult,
} from '@shared/api.interface';

interface CreateFormState {
  name: string;
  quotaPerMinute: string;
  quotaTotal: string;
}

const INITIAL_FORM: CreateFormState = {
  name: '',
  quotaPerMinute: '60',
  quotaTotal: '10000',
};

const ApiKeysTableSkeleton = () => (
  <div className="space-y-2 p-3" aria-label="正在加载 API key 列表">
    {Array.from({ length: 4 }).map((_item, index) => (
      <div
        key={index}
        className="flex items-center gap-4 rounded-[4px] bg-secondary/50 px-3 py-3"
      >
        <Skeleton className="h-3 w-24 shrink-0" />
        <Skeleton className="h-3 w-36 shrink-0" />
        <Skeleton className="h-3 w-20 shrink-0" />
        <Skeleton className="hidden h-3 w-32 shrink-0 sm:block" />
        <Skeleton className="hidden h-8 w-20 shrink-0 sm:block" />
      </div>
    ))}
  </div>
);

const quotaText = (item: AdminApiKeySummary): string =>
  item.quotaTotal === 0
    ? `${item.usedTotal} 次 / 不限`
    : `${item.usedTotal} / ${item.quotaTotal} 次`;

const AdminApiKeysPage = () => {
  const apiKeysQuery = useAdminApiKeys();
  const createMutation = useCreateAdminApiKey();
  const revokeMutation = useRevokeAdminApiKey();

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<CreateFormState>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<AdminCreateApiKeyResult | null>(
    null,
  );
  const [target, setTarget] = useState<AdminApiKeySummary | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const resetCreate = () => {
    setCreateOpen(false);
    setCreated(null);
    setForm(INITIAL_FORM);
    setFormError(null);
  };

  const handleCreate = () => {
    const name = form.name.trim();
    const perMinute = Number(form.quotaPerMinute);
    const total = Number(form.quotaTotal);
    if (!name) {
      setFormError('请填写这把 key 的用途名称');
      return;
    }
    if (!Number.isInteger(perMinute) || perMinute < 1) {
      setFormError('每分钟额度应为不小于 1 的整数');
      return;
    }
    if (!Number.isInteger(total) || total < 0) {
      setFormError('累计额度应为不小于 0 的整数，0 表示不限');
      return;
    }
    setFormError(null);
    createMutation.mutate(
      { name, quotaPerMinute: perMinute, quotaTotal: total },
      {
        onSuccess: (result) => {
          setCreated(result);
          setForm(INITIAL_FORM);
        },
        onError: (error: unknown) => {
          setFormError(
            getAdminErrorMessage(error, '签发失败，请重试'),
          );
        },
      },
    );
  };

  const handleCopyKey = async () => {
    if (!created) {
      return;
    }
    try {
      await navigator.clipboard.writeText(created.key);
      toast.success('完整 key 已复制');
    } catch {
      toast.error('复制失败，请手动选中复制');
    }
  };

  const handleConfirmRevoke = () => {
    if (!target) {
      return;
    }
    revokeMutation.mutate(target.id, {
      onSuccess: () => {
        setTarget(null);
        toast.success('这把 key 已吊销');
      },
      onError: (error: unknown) => {
        setTarget(null);
        setActionError(
          getAdminErrorMessage(error, '吊销失败，请重试'),
        );
      },
    });
  };

  const columns: TableColumnsType<AdminApiKeySummary> = [
    {
      title: '名称',
      dataIndex: 'name',
      width: 160,
      fixed: 'left',
      render: (value: string) => (
        <span className="break-all text-[12px] font-medium">
          {value || '—'}
        </span>
      ),
    },
    {
      title: 'Key（脱敏）',
      dataIndex: 'maskedKey',
      width: 200,
      render: (value: string) => (
        <span className="tnum break-all text-[12px] text-muted-foreground">
          {value || '—'}
        </span>
      ),
    },
    {
      title: '每分钟额度',
      dataIndex: 'quotaPerMinute',
      width: 110,
      render: (value: number) => (
        <span className="tnum text-[12px]">{value} 次</span>
      ),
    },
    {
      title: '累计用量',
      key: 'usage',
      width: 150,
      render: (_value: unknown, record: AdminApiKeySummary) => (
        <span className="tnum text-[12px]">{quotaText(record)}</span>
      ),
    },
    {
      title: '最后使用',
      dataIndex: 'lastUsedAt',
      width: 160,
      render: (value: string | null) => (
        <span className="tnum text-[12px] text-muted-foreground">
          {value ? formatGeneratedAt(value) : '尚未使用'}
        </span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'revoked',
      width: 96,
      render: (value: boolean) =>
        value ? (
          <span className="rounded-[2px] border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground">
            已吊销
          </span>
        ) : (
          <span className="rounded-[2px] border border-primary/40 px-1.5 py-0.5 text-[11px] text-primary">
            生效中
          </span>
        ),
    },
    {
      title: '签发时间',
      dataIndex: 'createdAt',
      width: 160,
      render: (value: string) => (
        <span className="tnum text-[12px] text-muted-foreground">
          {formatGeneratedAt(value)}
        </span>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 110,
      render: (_value: unknown, record: AdminApiKeySummary) =>
        record.revoked ? (
          <span className="text-[12px] text-muted-foreground">—</span>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 rounded-[4px] border-border/60 px-3 text-[12px]"
            aria-label={`吊销 API key ${record.name}`}
            onClick={() => {
              setActionError(null);
              setTarget(record);
            }}
          >
            吊销
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <p className="eyebrow">对外接口</p>
          <h1 className="font-display text-[30px] font-semibold leading-tight tracking-tight md:text-[32px]">
            API key
          </h1>
          <p className="max-w-2xl text-[13px] leading-6 text-muted-foreground">
            签发给外部调用方的 key 只保存哈希，完整值只在签发时显示一次。调用
            /api/v1 时带 Authorization: Bearer &lt;key&gt; 计入这把 key 的配额。
          </p>
        </div>
        <Button
          type="button"
          className="h-10 rounded-[4px] text-[13px] font-medium"
          onClick={() => {
            setFormError(null);
            setCreateOpen(true);
          }}
        >
          <Plus className="size-3.5" />
          签发新 key
        </Button>
      </header>

      {actionError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[4px] border border-primary/30 bg-primary/5 px-3 py-2.5 text-[12px] leading-5 text-primary"
        >
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
          <span>{actionError}</span>
        </div>
      ) : null}

      {apiKeysQuery.isError ? (
        <div className="sheet p-8 text-center">
          <AlertTriangle className="mx-auto size-5 text-status-expense" />
          <h2 className="font-display mt-3 text-base font-semibold">
            API key 列表没有加载出来
          </h2>
          <p className="mt-1 text-[12px] leading-6 text-muted-foreground">
            可能是网络或服务异常，重试一次。
          </p>
          <Button
            className="mt-4 h-10 rounded-[4px] text-[13px]"
            onClick={() => void apiKeysQuery.refetch()}
          >
            重试
          </Button>
        </div>
      ) : (
        <div
          className="sheet overflow-hidden"
          aria-busy={apiKeysQuery.isFetching}
        >
          {apiKeysQuery.isLoading ? (
            <ApiKeysTableSkeleton />
          ) : (
            <Table<AdminApiKeySummary>
              className="[&_.ant-table-thead_th]:bg-secondary/55! [&_.ant-table-tbody_tr:hover_td]:bg-secondary/40!"
              columns={columns}
              dataSource={apiKeysQuery.data?.items ?? []}
              rowKey="id"
              loading={false}
              scroll={{ x: 1180 }}
              locale={{
                emptyText: (
                  <div className="py-12 text-[12px] text-muted-foreground">
                    还没有签发过 API key
                  </div>
                ),
              }}
              pagination={false}
            />
          )}
        </div>
      )}

      <Dialog
        open={createOpen}
        onOpenChange={(open: boolean) => {
          if (!open) {
            resetCreate();
          }
        }}
      >
        <DialogContent className="max-w-[480px] rounded-[6px]">
          {created ? (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-[17px] font-semibold tracking-tight">
                  这是完整 key，只显示这一次
                </DialogTitle>
                <DialogDescription className="text-[12px] leading-6 text-muted-foreground">
                  关闭弹窗后就再也查不到完整值，只能看到脱敏前缀。请立刻复制保存到调用方。
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="surface-inset break-all p-3 text-[12px] leading-6">
                  <span className="tnum">{created.key}</span>
                </div>
                <div className="flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                  <span>每分钟 {created.item.quotaPerMinute} 次</span>
                  <span>
                    累计{' '}
                    {created.item.quotaTotal === 0
                      ? '不限'
                      : `${created.item.quotaTotal} 次`}
                  </span>
                </div>
              </div>
              <DialogFooter className="gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 rounded-[4px] border-border/60 text-[13px]"
                  onClick={() => void handleCopyKey()}
                >
                  <Copy className="size-3.5" />
                  复制完整 key
                </Button>
                <Button
                  type="button"
                  className="h-9 rounded-[4px] text-[13px] font-medium"
                  onClick={resetCreate}
                >
                  我已保存
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-[17px] font-semibold tracking-tight">
                  签发新 API key
                </DialogTitle>
                <DialogDescription className="text-[12px] leading-6 text-muted-foreground">
                  给这把 key 起一个能认出调用方的名字，并设好配额；之后可以在列表里吊销。
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="api-key-name" className="text-[12px]">
                    名称
                  </Label>
                  <Input
                    id="api-key-name"
                    value={form.name}
                    maxLength={64}
                    placeholder="例如：合作方账单查询"
                    className="h-10 rounded-[4px] text-[13px]"
                    onChange={(event) => {
                      setForm((prev) => ({
                        ...prev,
                        name: event.target.value,
                      }));
                    }}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="api-key-per-minute"
                      className="text-[12px]"
                    >
                      每分钟上限（次）
                    </Label>
                    <Input
                      id="api-key-per-minute"
                      inputMode="numeric"
                      value={form.quotaPerMinute}
                      className="tnum h-10 rounded-[4px] text-[13px]"
                      onChange={(event) => {
                        setForm((prev) => ({
                          ...prev,
                          quotaPerMinute: event.target.value,
                        }));
                      }}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="api-key-total"
                      className="text-[12px]"
                    >
                      累计上限（次，0 不限）
                    </Label>
                    <Input
                      id="api-key-total"
                      inputMode="numeric"
                      value={form.quotaTotal}
                      className="tnum h-10 rounded-[4px] text-[13px]"
                      onChange={(event) => {
                        setForm((prev) => ({
                          ...prev,
                          quotaTotal: event.target.value,
                        }));
                      }}
                    />
                  </div>
                </div>
                {formError ? (
                  <p
                    role="alert"
                    className="text-[12px] leading-5 text-primary"
                  >
                    {formError}
                  </p>
                ) : null}
              </div>
              <DialogFooter className="gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 rounded-[4px] border-border/60 text-[13px]"
                  onClick={resetCreate}
                  disabled={createMutation.isPending}
                >
                  取消
                </Button>
                <Button
                  type="button"
                  className="h-9 rounded-[4px] text-[13px] font-medium"
                  onClick={handleCreate}
                  disabled={createMutation.isPending}
                >
                  <KeyRound className="size-3.5" />
                  {createMutation.isPending ? '正在签发…' : '签发'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={target !== null}
        onOpenChange={(open: boolean) => {
          if (!open) {
            setTarget(null);
          }
        }}
      >
        <DialogContent className="max-w-[400px] rounded-[6px]">
          <DialogHeader>
            <DialogTitle className="font-display text-[17px] font-semibold tracking-tight">
              吊销这把 key？
            </DialogTitle>
            <DialogDescription className="text-[12px] leading-6 text-muted-foreground">
              {target
                ? `${target.name}（${target.maskedKey}）会立即失效，调用方再请求会收到 401，需要重新签发。`
                : '该 key 会立即失效。'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-[4px] border-border/60 text-[13px]"
              onClick={() => setTarget(null)}
              disabled={revokeMutation.isPending}
            >
              取消
            </Button>
            <Button
              type="button"
              className="h-9 rounded-[4px] text-[13px] font-medium"
              onClick={handleConfirmRevoke}
              disabled={revokeMutation.isPending}
            >
              {revokeMutation.isPending ? '正在吊销…' : '确认吊销'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminApiKeysPage;
