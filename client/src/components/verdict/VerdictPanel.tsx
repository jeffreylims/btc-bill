import type { ViewConclusion } from '@shared/api.interface';
import { Skeleton } from '@client/src/components/ui/skeleton';

import VerdictCard from './VerdictCard';

interface VerdictPanelProps {
  conclusion?: ViewConclusion | null;
  loading?: boolean;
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

const VerdictPanel = ({ conclusion, loading }: VerdictPanelProps) => {
  if (loading) {
    return <VerdictSkeleton />;
  }
  if (!conclusion) {
    return null;
  }
  return <VerdictCard conclusion={conclusion} />;
};

export default VerdictPanel;
