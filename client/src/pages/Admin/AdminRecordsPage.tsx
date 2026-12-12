import { ShieldCheck } from 'lucide-react';

const AdminRecordsPage = () => {
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="eyebrow">隐私口径</p>
          <h1 className="font-display text-[30px] font-semibold leading-tight tracking-tight md:text-[32px]">
            隐私说明
          </h1>
          <p className="max-w-2xl text-[13px] leading-6 text-muted-foreground">
            按隐私口径，本站不保存查询过的地址与历史账单。
          </p>
        </div>
      </header>

      <div className="surface-card p-8 text-center">
        <ShieldCheck className="mx-auto size-5 text-status-income" />
        <h2 className="font-display mt-3 text-base font-semibold">
          没有可查看的查询记录
        </h2>
        <p className="mx-auto mt-1 max-w-md text-[12px] leading-6 text-muted-foreground">
          前台查询不落库：不记录地址、查询时间与账单内容，也不导出历史查询名单。
          用于防滥用的调用次数只在短期计数窗口内统计，到期自动清理，不关联到个人。
        </p>
      </div>
    </div>
  );
};

export default AdminRecordsPage;
