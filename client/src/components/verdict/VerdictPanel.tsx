import { Skeleton } from '@client/src/components/ui/skeleton';
import { useVerdict } from '@client/src/hooks/useVerdict';
import type { VerdictChain } from '@client/src/api/verdict';

import VerdictCard from './VerdictCard';

interface VerdictPanelProps {
  chain: VerdictChain;
  address: string;
}

const VerdictSkeleton = () => (
  <section className="surface-card px-6 py-7 md:px-10 md:py-9">
    <Skeleton className="h-3 w-20" />
    <div className="mt-4 flex items-center gap-3">
      <Skeleton className="h-6 w-20 rounded-full" />
      <Skeleton className="h-3 w-28" />
    </div>
    <Skeleton className="mt-6 h-10 w-[82%] max-w-[520px]" />
    <Skeleton className="mt-2.5 h-10 w-[56%] max-w-[340px]" />
    <Skeleton className="mt-6 h-3 w-28" />
    <div className="mt-7 border-t border-border/60 pt-4">
      <Skeleton className="h-3 w-full max-w-[560px]" />
      <Skeleton className="mt-2 h-3 w-2/3 max-w-[380px]" />
    </div>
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
