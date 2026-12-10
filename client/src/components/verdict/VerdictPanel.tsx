import { Skeleton } from '@client/src/components/ui/skeleton';
import { useVerdict } from '@client/src/hooks/useVerdict';
import type { VerdictChain } from '@client/src/api/verdict';

import VerdictCard from './VerdictCard';

interface VerdictPanelProps {
  chain: VerdictChain;
  address: string;
}

const VerdictSkeleton = () => (
  <section className="rounded-lg border border-border bg-card p-5 md:p-6">
    <div className="flex items-start gap-3">
      <Skeleton className="size-9 shrink-0 rounded-full" />
      <div className="w-full space-y-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-7 w-3/4" />
      </div>
    </div>
    <div className="mt-4 flex gap-2">
      <Skeleton className="h-6 w-20" />
      <Skeleton className="h-6 w-28" />
    </div>
    <Skeleton className="mt-4 h-3 w-32" />
    <Skeleton className="mt-4 h-3 w-full" />
  </section>
);

const VerdictPanel = ({ chain, address }: VerdictPanelProps) => {
  const query = useVerdict(chain, address);

  if (query.isLoading) {
    return <VerdictSkeleton />;
  }

  return <VerdictCard verdict={query.isError ? null : query.data} />;
};

export default VerdictPanel;
