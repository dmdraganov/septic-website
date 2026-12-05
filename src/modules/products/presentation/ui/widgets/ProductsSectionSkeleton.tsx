import { Skeleton } from '@/shared/presentation/components/Skeleton';
export function ProductsSectionSkeleton() {
  return (
    <div className="product-grid product-grid-skeleton" aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <div className="product-card" key={index}>
          <div className="product-photo" />
          <div className="product-card-lead">
            <div className="grid h-8 content-center">
              <Skeleton className="h-5 w-2/3" />
            </div>
            <div className="product-users grid h-[26px] content-center">
              <Skeleton className="h-3.5 w-2/5" />
            </div>
            <div className="card-specs">
              {[0, 1].map((spec) => (
                <div className="grid gap-1" key={spec}>
                  <Skeleton className="h-3 w-4/5" />
                  <Skeleton className="h-3.5 w-2/3" />
                </div>
              ))}
            </div>
          </div>
          <div className="product-summary grid h-[22px] content-center">
            <Skeleton className="h-3 w-3/4" />
          </div>
          <div className="card-bottom">
            <div className="grid h-9 content-center md:h-10">
              <Skeleton className="h-5 w-28" />
            </div>
            <div className="caption grid h-[22px] content-center">
              <Skeleton className="h-3 w-44" />
            </div>
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
