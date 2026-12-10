import { Skeleton } from '@client/src/components/ui/skeleton';

const HomePageSkeleton = () => (
  <div className="rise mx-auto w-full max-w-[980px] pb-4">
    <Skeleton className="h-3 w-28" />
    <Skeleton className="mt-6 h-12 w-[78%] max-w-[620px]" />
    <Skeleton className="mt-3 h-12 w-[58%] max-w-[460px]" />
    <Skeleton className="mt-5 h-5 w-full max-w-[560px]" />

    <div className="surface-card mt-9 p-5 md:p-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-3 w-32" />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-10 w-[104px] rounded-full" />
        ))}
      </div>
      <Skeleton className="mt-6 h-3 w-28" />
      <div className="mt-2 flex gap-2 rounded-[20px] bg-secondary/70 p-2">
        <Skeleton className="h-12 flex-1 rounded-[15px]" />
        <Skeleton className="h-12 w-28 rounded-[15px]" />
      </div>
    </div>

    <div className="mt-10 grid gap-7 border-t border-border/70 pt-8 sm:grid-cols-3">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index}>
          <Skeleton className="size-9 rounded-[12px]" />
          <Skeleton className="mt-4 h-4 w-32" />
          <Skeleton className="mt-2 h-3 w-full" />
          <Skeleton className="mt-1.5 h-3 w-4/5" />
        </div>
      ))}
    </div>
  </div>
);

export default HomePageSkeleton;
