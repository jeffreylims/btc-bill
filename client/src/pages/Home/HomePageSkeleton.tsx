import { Skeleton } from '@client/src/components/ui/skeleton';

const HomePageSkeleton = () => (
  <div className="rise mx-auto w-full max-w-[980px] pb-4">
    <Skeleton className="h-3 w-28" />
    <Skeleton className="mt-6 h-12 w-[78%] max-w-[620px]" />
    <Skeleton className="mt-3 h-12 w-[58%] max-w-[460px]" />
    <Skeleton className="mt-5 h-5 w-full max-w-[560px]" />

    <div className="sheet mt-9 p-4 md:p-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-3 w-32" />
      </div>
      <div className="mt-3 flex flex-wrap gap-px">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-9 w-[100px] rounded-[4px]" />
        ))}
      </div>
      <Skeleton className="mt-3 h-3 w-28" />
      <div className="rule mt-3 pt-3">
        <Skeleton className="h-3 w-24" />
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
          <Skeleton className="h-10 flex-1" />
          <Skeleton className="h-10 w-28" />
        </div>
      </div>
    </div>

    <div className="mt-10 grid gap-6 border-t border-border pt-6 sm:grid-cols-3">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index}>
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-2 h-3 w-full" />
          <Skeleton className="mt-1.5 h-3 w-4/5" />
        </div>
      ))}
    </div>
  </div>
);

export default HomePageSkeleton;
