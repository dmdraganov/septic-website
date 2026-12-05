import { Skeleton } from '@/shared/presentation/components/Skeleton';

export function ReviewsSectionSkeleton() {
  return (
    <>
      <div className="reviews-controls" aria-hidden="true">
        <div className="reviews-navigation">
          <Skeleton className="reviews-counter h-3.5 w-14" />
          <Skeleton className="size-11" />
          <Skeleton className="size-11" />
        </div>
      </div>
      <div className="reviews-track reviews-track-skeleton" aria-hidden="true">
        {[0, 1, 2].map((index) => (
          <div className="review-slide" key={index}>
            <div className="review-card">
              <div className="review-card-top">
                <div className="review-card-author w-full">
                  <Skeleton className="review-avatar" />
                  <div className="grid h-13 min-w-0 flex-1 content-center gap-2">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
              </div>
              <div className="grid">
                {['w-full', 'w-11/12', 'w-full', 'w-4/5', 'w-3/5'].map(
                  (width, line) => (
                    <div className="grid h-[26px] content-center" key={line}>
                      <Skeleton className={`h-3 ${width}`} />
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
