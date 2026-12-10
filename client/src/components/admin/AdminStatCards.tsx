import { Fingerprint, Search } from 'lucide-react';

import type { AdminStats } from '@shared/api.interface';

interface AdminStatCardsProps {
  stats: AdminStats;
}

const AdminStatCards = ({ stats }: AdminStatCardsProps) => (
  <div
    className="grid gap-4 sm:grid-cols-2"
    data-ai-section-type="card-stat"
  >
    <div className="surface-card p-5 md:p-6">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Search className="size-3.5" />
        <p className="text-[12px] font-medium">总查询次数</p>
      </div>
      <p className="tnum font-display mt-4 text-[38px] font-semibold leading-none tracking-tight md:text-[40px]">
        {stats.totalQueries.toLocaleString('zh-CN')}
      </p>
      <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
        含成功与失败的每一次地址查询
      </p>
    </div>

    <div className="surface-card p-5 md:p-6">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Fingerprint className="size-3.5" />
        <p className="text-[12px] font-medium">不重复查询地址</p>
      </div>
      <p className="tnum font-display mt-4 text-[38px] font-semibold leading-none tracking-tight md:text-[40px]">
        {stats.uniqueAddresses.toLocaleString('zh-CN')}
      </p>
      <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
        按地址去重，同一个地址只算一个
      </p>
    </div>
  </div>
);

export default AdminStatCards;
