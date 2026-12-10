import { Skeleton } from '@client/src/components/ui/skeleton';

const HomePageSkeleton = () => (
  <div className="rise space-y-8">
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-12">
      <section>
        <Skeleton className="h-3 w-44" />
        <Skeleton className="mt-4 h-10 w-64" />
        <Skeleton className="mt-3 h-4 w-full max-w-xl" />

        <div className="mt-7 rounded-lg border border-border bg-card p-4 shadow-sm md:p-5">
          <div className="mb-4 border-b border-border pb-4">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <Skeleton className="h-3 w-12" />
              <Skeleton className="h-3 w-28" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-[54px] w-full" />
              ))}
            </div>
          </div>
          <Skeleton className="h-3 w-20" />
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <Skeleton className="h-10 flex-1" />
            <Skeleton className="h-10 w-28" />
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-border bg-card p-4">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-3 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-5/6" />
        </div>
      </section>

      <aside className="rounded-lg border border-border bg-card p-5 shadow-sm">
        <Skeleton className="h-4 w-40" />
        <div className="mt-5 space-y-5">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </div>
        <Skeleton className="mt-6 h-px w-full" />
        <Skeleton className="mt-4 h-3 w-32" />
      </aside>
    </div>
  </div>
);

export default HomePageSkeleton;
