import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { Check, Link2, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';

import {
  BILL_SHARE_EXPIRY_HOURS,
  BILL_SHARE_EXPIRY_LABELS,
  BILL_SHARE_MAX_VIEWS_DEFAULT,
  BILL_SHARE_MAX_VIEWS_LIMIT,
  BILL_SHARE_MAX_VIEWS_MIN,
  type BillShareExpiryHours,
  type CreateBillShareResult,
} from '@shared/api.interface';
import { getChainErrorMessage } from '@client/src/api/btc';
import CopyButton from '@client/src/components/bill/CopyButton';
import { Button } from '@client/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@client/src/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Input } from '@client/src/components/ui/input';
import { Label } from '@client/src/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@client/src/components/ui/radio-group';
import { useCreateBillShare } from '@client/src/hooks/useBillShare';
import { resolveShareUrl } from '@client/src/utils/app-url';

const shareFormSchema = z.object({
  expiresInHours: z.enum(['24', '168', '720']),
  maxViews: z
    .string()
    .refine((text) => {
      const value = Number(text);
      return (
        text.trim() !== '' &&
        Number.isInteger(value) &&
        value >= BILL_SHARE_MAX_VIEWS_MIN &&
        value <= BILL_SHARE_MAX_VIEWS_LIMIT
      );
    }, `请填 ${BILL_SHARE_MAX_VIEWS_MIN}–${BILL_SHARE_MAX_VIEWS_LIMIT} 之间的整数`),
});

type ShareFormValues = z.input<typeof shareFormSchema>;

const toExpiryHours = (value: ShareFormValues['expiresInHours']): BillShareExpiryHours => {
  const parsed = Number(value);
  return (
    BILL_SHARE_EXPIRY_HOURS.find((hours) => hours === parsed) ?? 24
  );
};

interface BillShareDialogProps {
  chain: string;
  address: string;
}

const BillShareDialog = ({ chain, address }: BillShareDialogProps) => {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<CreateBillShareResult | null>(null);
  const mutation = useCreateBillShare();
  const form = useForm<ShareFormValues>({
    resolver: zodResolver(shareFormSchema),
    defaultValues: {
      expiresInHours: '24',
      maxViews: String(BILL_SHARE_MAX_VIEWS_DEFAULT),
    },
  });

  const handleOpenChange = (next: boolean): void => {
    setOpen(next);
    if (!next) {
      setResult(null);
      form.reset({
        expiresInHours: '24',
        maxViews: String(BILL_SHARE_MAX_VIEWS_DEFAULT),
      });
    }
  };

  const onSubmit: SubmitHandler<ShareFormValues> = (data) => {
    mutation.mutate(
      {
        chain,
        address,
        expiresInHours: toExpiryHours(data.expiresInHours),
        maxViews: Number(data.maxViews),
      },
      {
        onSuccess: (created: CreateBillShareResult) => {
          setResult(created);
          toast.success('分享链接已生成，复制后发给对方');
        },
        onError: (error: unknown) => {
          toast.error(
            getChainErrorMessage(
              error,
              '生成分享链接失败，请稍后重试。',
            ),
          );
        },
      },
    );
  };

  const shareUrl = result ? resolveShareUrl(result.sharePath) : '';

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <Share2 className="size-3.5" />
          分享
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>分享这份账单</DialogTitle>
          <DialogDescription>
            对方打开链接只能看这份账单，不能查询别的地址，也不会出现后台入口。
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2 rounded-[4px] border border-border bg-muted/40 px-3 py-2.5">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" />
              <p className="text-[12px] leading-5 text-muted-foreground">
                链接只在这里显示一次，请现在复制保存。有效期至
                {result.expiresAtText}，最多可打开 {result.maxViews} 次。
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bill-share-url">分享链接</Label>
              <div className="flex gap-2">
                <Input
                  id="bill-share-url"
                  readOnly
                  value={shareUrl}
                  className="tnum text-[12px]"
                  onFocus={(event) => event.currentTarget.select()}
                />
                <CopyButton value={shareUrl} label="复制" />
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setResult(null)}
              >
                <Link2 className="size-3.5" />
                再生成一个
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => handleOpenChange(false)}
              >
                完成
              </Button>
            </div>
          </div>
        ) : (
          <Form {...form}>
            <form
              noValidate
              className="space-y-5"
              onSubmit={form.handleSubmit(onSubmit)}
            >
              <FormField
                control={form.control}
                name="expiresInHours"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>有效期</FormLabel>
                    <FormControl>
                      <RadioGroup
                        value={field.value}
                        onValueChange={field.onChange}
                        className="grid grid-cols-3 gap-2"
                      >
                        {BILL_SHARE_EXPIRY_HOURS.map((hours) => (
                          <label
                            key={hours}
                            htmlFor={`bill-share-expiry-${hours}`}
                            className="flex cursor-pointer items-center gap-2 rounded-[4px] border border-border px-2.5 py-2 text-[12px] has-[[data-state=checked]]:border-primary"
                          >
                            <RadioGroupItem
                              id={`bill-share-expiry-${hours}`}
                              value={String(hours)}
                            />
                            {BILL_SHARE_EXPIRY_LABELS[hours]}
                          </label>
                        ))}
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="maxViews"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>可打开次数</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={BILL_SHARE_MAX_VIEWS_MIN}
                        max={BILL_SHARE_MAX_VIEWS_LIMIT}
                        step={1}
                        {...field}
                      />
                    </FormControl>
                    <p className="text-[11px] leading-5 text-muted-foreground">
                      每打开一次计数 1 次，用完或过期后链接自动失效。默认{' '}
                      {BILL_SHARE_MAX_VIEWS_DEFAULT} 次。
                    </p>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex justify-end">
                <Button type="submit" disabled={mutation.isPending}>
                  {mutation.isPending ? '生成中…' : '生成分享链接'}
                </Button>
              </div>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default BillShareDialog;
