import type { ReactNode } from 'react';
import { ResolvedRegion } from '@/shared/presentation/components/AsyncRegion';
import { ReloadDataNotice } from '@/shared/presentation/components/ReloadDataNotice';
import { readPublicReviews } from '../public-reviews-cache';
import { ReviewsCarousel } from './ReviewsCarousel';
import reviewsStyles from '../styles/reviews.module.css';

export function ReviewsSection({
  productSlug,
  productName,
}: {
  productSlug?: string;
  productName?: string;
}) {
  const titleId = productSlug ? 'product-reviews-title' : 'reviews-title';
  function renderSection(content: ReactNode) {
    return (
      <section
        className="section white-section"
        id="reviews"
        aria-labelledby={titleId}
      >
        <div className={`${reviewsStyles.reviewsContent} container`}>
          <h2 id={titleId}>
            {productName ? 'Отзывы о модели ' + productName : 'Отзывы клиентов'}
          </h2>
          {content}
        </div>
      </section>
    );
  }

  return (
    <ResolvedRegion
      value={readPublicReviews(productSlug)}
      errorOperation="reviews.load_public"
      errorFallback={renderSection(
        <ReloadDataNotice message="Не удалось загрузить отзывы." />
      )}
    >
      {(reviews) =>
        reviews.length
          ? renderSection(
              <ReviewsCarousel reviews={reviews} titleId={titleId} />
            )
          : null
      }
    </ResolvedRegion>
  );
}
