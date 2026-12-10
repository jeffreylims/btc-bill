import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { RotateCcw, Search } from 'lucide-react';
import { z } from 'zod';

import { Button } from '@client/src/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Input } from '@client/src/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import type { AdminQueryRecordFilter } from '@shared/api.interface';

import AdminDatePicker from './AdminDatePicker';

const filterSchema = z
  .object({
    address: z
      .string()
      .max(120, '地址最多 120 个字符'),
    from: z.string(),
    to: z.string(),
    success: z.enum(['all', 'success', 'fail']),
  })
  .refine(
    (values) =>
      !values.from || !values.to || values.from <= values.to,
    {
      message: '开始日期不能晚于结束日期',
      path: ['to'],
    },
  );

type FilterValues = z.infer<typeof filterSchema>;

interface AdminRecordFiltersProps {
  onApply: (filter: AdminQueryRecordFilter) => void;
  onReset: () => void;
  isBusy: boolean;
}

const AdminRecordFilters = ({
  onApply,
  onReset,
  isBusy,
}: AdminRecordFiltersProps) => {
  const form = useForm<FilterValues>({
    resolver: zodResolver(filterSchema),
    defaultValues: {
      address: '',
      from: '',
      to: '',
      success: 'all',
    },
  });

  const onSubmit: SubmitHandler<FilterValues> = (values) => {
    const address = values.address.trim();
    onApply({
      address: address || undefined,
      from: values.from || undefined,
      to: values.to || undefined,
      success:
        values.success === 'all' ? undefined : values.success === 'success',
    });
  };

  const handleReset = () => {
    form.reset({
      address: '',
      from: '',
      to: '',
      success: 'all',
    });
    onReset();
  };

  return (
    <div className="surface-card p-5 md:p-6">
      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
          className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1.35fr)_160px_160px_150px_auto] xl:items-end"
        >
          <FormField
            control={form.control}
            name="address"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px] text-muted-foreground">
                  地址包含
                </FormLabel>
                <FormControl>
                  <Input
                    placeholder="输入地址片段，支持模糊匹配"
                    className="tnum h-10 rounded-[12px] text-[13px]"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="from"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px] text-muted-foreground">
                  开始日期
                </FormLabel>
                <FormControl>
                  <AdminDatePicker
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="不限"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="to"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px] text-muted-foreground">
                  结束日期
                </FormLabel>
                <FormControl>
                  <AdminDatePicker
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="不限"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="success"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px] text-muted-foreground">
                  查询结果
                </FormLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                >
                  <FormControl>
                    <SelectTrigger
                      ref={field.ref}
                      onBlur={field.onBlur}
                      aria-label="按查询结果筛选"
                      className="h-10 rounded-[12px] bg-background text-[13px]"
                    >
                      <SelectValue placeholder="全部结果" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="all">全部结果</SelectItem>
                    <SelectItem value="success">仅成功</SelectItem>
                    <SelectItem value="fail">仅失败</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="flex gap-2 md:col-span-2 xl:col-span-1">
            <Button
              type="submit"
              className="h-10 rounded-[12px] text-[13px] font-medium"
              disabled={isBusy}
            >
              <Search className="size-3.5" />
              查询
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-[12px] border-border/60 text-[13px]"
              onClick={handleReset}
              disabled={isBusy}
            >
              <RotateCcw className="size-3.5" />
              重置
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
};

export default AdminRecordFilters;
