import { SearchX } from 'lucide-react';

import {
  Card,
  CardContent,
  CardHeader,
} from '@client/src/components/ui/card';
import { shortenMiddle } from '@client/src/utils/btc';
import type { AdminTopAddress } from '@shared/api.interface';

interface AdminTopAddressesProps {
  addresses: AdminTopAddress[];
}

const AdminTopAddresses = ({
  addresses,
}: AdminTopAddressesProps) => {
  const maxCount = Math.max(
    1,
    ...addresses.map((item: AdminTopAddress) => item.queryCount),
  );

  return (
    <Card className="rounded-md border-card-border bg-card shadow-sm">
      <CardHeader className="space-y-1 p-5 pb-0">
        <h2 className="font-display text-base font-semibold">
          热门地址 Top 8
        </h2>
        <p className="text-[11px] leading-5 text-muted-foreground">
          按查询次数排序，含全部历史
        </p>
      </CardHeader>
      <CardContent className="p-5 pt-4">
        {addresses.length === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center gap-2 text-muted-foreground">
            <SearchX className="size-5" strokeWidth={1.5} />
            <p className="text-[12px]">还没有查询记录</p>
          </div>
        ) : (
          <ol className="space-y-3.5">
            {addresses.map((item: AdminTopAddress, index: number) => (
              <li key={item.address} className="space-y-1.5">
                <div className="flex items-baseline gap-2">
                  <span className="tnum w-5 shrink-0 text-[11px] text-muted-foreground">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span
                    className="tnum min-w-0 flex-1 break-all text-[11px] leading-5"
                    title={item.address}
                  >
                    {shortenMiddle(item.address, 14, 8)}
                  </span>
                  <span className="tnum shrink-0 text-[12px] font-medium">
                    {item.queryCount} 次
                  </span>
                </div>
                <div className="ml-7 h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{
                      width: `${Math.max(
                        4,
                        (item.queryCount / maxCount) * 100,
                      )}%`,
                    }}
                  />
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
};

export default AdminTopAddresses;
