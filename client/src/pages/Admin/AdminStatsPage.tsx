import AdminUpstreamHealth from '@client/src/components/admin/AdminUpstreamHealth';

const AdminStatsPage = () => {
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="eyebrow">后台概览</p>
          <h1 className="font-display text-[30px] font-semibold leading-tight tracking-tight md:text-[32px]">
            上游服务健康
          </h1>
          <p className="max-w-2xl text-[13px] leading-6 text-muted-foreground">
            只监控各公开节点的可用状态与耗时；按隐私口径，前台查询历史不落库，不提供查询量与地址统计。
          </p>
        </div>
      </header>

      <AdminUpstreamHealth />
    </div>
  );
};

export default AdminStatsPage;
