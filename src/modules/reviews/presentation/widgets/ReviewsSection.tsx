'use client';

import { publishedReviews } from '../data/reviews';
import { ReviewsCarousel } from './ReviewsCarousel';

export function ReviewsSection({ productSlug }: { productSlug?: string }) {
  const visibleReviews = productSlug
    ? publishedReviews.filter((review) => review.productSlug === productSlug)
    : publishedReviews;
  if (!visibleReviews.length) return null;
  return (
    <ReviewsCarousel
      key={productSlug ?? 'all'}
      reviews={visibleReviews}
      productSlug={productSlug}
    />
  );
}
