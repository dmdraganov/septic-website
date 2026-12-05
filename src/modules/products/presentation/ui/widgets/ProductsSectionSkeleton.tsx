import { Skeleton } from '@/shared/presentation/components/Skeleton';
import catalogStyles from '../styles/catalog.module.css';
export function ProductsSectionSkeleton() {
  return (
    <div
      className={`${catalogStyles.productGrid} ${catalogStyles.productGridSkeleton}`}
      aria-hidden="true"
    >
      {[0, 1, 2].map((index) => (
        <div className={catalogStyles.productCard} key={index}>
          <div className={catalogStyles.productPhoto} />
          <div className="product-card-lead">
            <div className="grid h-8 content-center">
              <Skeleton className="h-5 w-2/3" />
            </div>
            <div
              className={`${catalogStyles.productUsers} grid h-[26px] content-center`}
            >
              <Skeleton className="h-3.5 w-2/5" />
            </div>
            <div className={catalogStyles.cardSpecs}>
              {[0, 1].map((spec) => (
                <div className="grid gap-1" key={spec}>
                  <Skeleton className="h-3 w-4/5" />
                  <Skeleton className="h-3.5 w-2/3" />
                </div>
              ))}
            </div>
          </div>
          <div
            className={`${catalogStyles.productSummary} grid h-[22px] content-center`}
          >
            <Skeleton className="h-3 w-3/4" />
          </div>
          <div className={catalogStyles.cardBottom}>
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
