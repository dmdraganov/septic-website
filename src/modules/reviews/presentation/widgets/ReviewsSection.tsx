import { publishedReviewRows } from '../../application/review-publication';
import { ReviewsCarousel } from './ReviewsCarousel';

export async function ReviewsSection({
  productSlug,
}: {
  productSlug?: string;
}) {
  const visibleReviews = await publishedReviewRows(productSlug);
  if (!visibleReviews.length) return null;
  return (
    <ReviewsCarousel
      key={productSlug ?? 'all'}
      reviews={visibleReviews}
      productSlug={productSlug}
    />
  );
}
