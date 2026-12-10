import { Fingerprint, Search } from 'lucide-react';

import { Card } from '@client/src/components/ui/card';
import type { AdminStats } from '@shared/api.interface';

interface AdminStatCardsProps {
  stats: AdminStats;
}

const AdminStatCards = ({ stats }: AdminStatCardsProps) => (
  <div
    className="grid gap-4 sm:grid-cols-2"
    data-ai-section-type="card-stat"
  >
    <Card className="relative min-h-[128px] overflow-hidden rounded-lg border-border bg-card p-5 shadow-sm">
      <div className="absolute inset-x-0 top-0 h-0.5 bg-primary" aria-hidden="true" />
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="tnum text-[10px] text-muted-foreground">01</span>
            <p className="text-[12px] text-muted-foreground">
              总查询次数
            </p>
          </div>
          <p className="tnum mt-2 font-display text-[32px] font-bold leading-none tracking-tight">
            {stats.totalQueries.toLocaleString('zh-CN')}
          </p>
          <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
            含成功与失败的每一次地址查询
          </p>
        </div>
        <div className="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Search className="size-4" strokeWidth={1.75} />
        </div>
      </div>
    </Card>

    <Card className="relative min-h-[128px] overflow-hidden rounded-lg border-border bg-card p-5 shadow-sm">
      <div className="absolute inset-x-0 top-0 h-0.5 bg-status-income" aria-hidden="true" />
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="tnum text-[10px] text-muted-foreground">02</span>
            <p className="text-[12px] text-muted-foreground">
              不重复查询地址
            </p>
          </div>
          <p className="tnum mt-2 font-display text-[32px] font-bold leading-none tracking-tight">
            {stats.uniqueAddresses.toLocaleString('zh-CN')}
          </p>
          <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
            按地址去重，同一个地址只算一个
          </p>
        </div>
        <div className="flex size-9 items-center justify-center rounded-md bg-status-income-soft text-status-income">
          <Fingerprint className="size-4" strokeWidth={1.75} />
        </div>
      </div>
    </Card>
  </div>
);

export default AdminStatCards;
