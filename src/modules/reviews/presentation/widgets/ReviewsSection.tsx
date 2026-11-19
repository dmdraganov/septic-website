import { publishedReviewRows } from '../../application/review-publication';
import { ReviewsCarousel } from './ReviewsCarousel';
import { ReviewsSectionSkeleton } from './ReviewsSectionSkeleton';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { ReloadDataNotice } from '@/shared/presentation/components/ReloadDataNotice';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
export function ReviewsSection({
  productSlug,
  productName,
}: {
  productSlug?: string;
  productName?: string;
}) {
  const titleId = productSlug ? 'product-reviews-title' : 'reviews-title';
  const reviews = publishedReviewRows(productSlug).catch((error: unknown) => {
    logUnexpectedError('reviews.load_public_list', error);
    return null;
  });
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
        <AsyncRegion
          value={reviews}
          resetKey={productSlug ?? 'all'}
          label="Загружаем отзывы…"
          fallback={<ReviewsSectionSkeleton />}
        >
          {(reviews) =>
            reviews === null ? (
              <ReloadDataNotice message="Отзывы временно недоступны." />
            ) : reviews.length ? (
              <ReviewsCarousel
                key={productSlug ?? 'all'}
                reviews={reviews}
                titleId={titleId}
              />
            ) : (
              <span className="reviews-empty-result" hidden />
            )
          }
        </AsyncRegion>
      </div>
    </section>
  );
}
