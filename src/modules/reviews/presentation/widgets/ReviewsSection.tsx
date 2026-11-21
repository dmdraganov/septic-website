import { Suspense } from 'react';
import { readPublicReviews } from '../public-reviews-cache';
import { ReviewsCarousel } from './ReviewsCarousel';
import { ReviewsSectionSkeleton } from './ReviewsSectionSkeleton';
import { SkeletonStatus } from '@/shared/presentation/components/Skeleton';

export function ReviewsSection({
  productSlug,
  productName,
}: {
  productSlug?: string;
  productName?: string;
}) {
  const titleId = productSlug ? 'product-reviews-title' : 'reviews-title';
  return (
    <section
      className="section white-section reviews-section"
      id="reviews"
      aria-labelledby={titleId}
    >
      <div className="reviews-content container">
        <h2 id={titleId}>
          {productName ? 'Отзывы о модели ' + productName : 'Отзывы клиентов'}
        </h2>
        <Suspense
          key={productSlug ?? 'all'}
          fallback={
            <>
              <SkeletonStatus>Загружаем отзывы…</SkeletonStatus>
              <ReviewsSectionSkeleton />
            </>
          }
        >
          <PublicReviews productSlug={productSlug} titleId={titleId} />
        </Suspense>
      </div>
    </section>
  );
}

async function PublicReviews({
  productSlug,
  titleId,
}: {
  productSlug?: string;
  titleId: string;
}) {
  const reviews = await readPublicReviews(productSlug);
  return reviews.length ? (
    <ReviewsCarousel reviews={reviews} titleId={titleId} />
  ) : (
    <span className="reviews-empty-result" hidden />
  );
}
