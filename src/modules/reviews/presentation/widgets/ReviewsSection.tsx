import { publishedReviewRows } from '../../application/review-publication';
import { ReviewsCarousel } from './ReviewsCarousel';
import { ReloadSection } from '@/shared/presentation/components/ReloadSection';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';

export async function ReviewsSection({
  productSlug,
}: {
  productSlug?: string;
}) {
  const visibleReviews = await publishedReviewRows(productSlug).catch(
    (error: unknown) => {
      logUnexpectedError('reviews.load_public_list', error);
      return null;
    }
  );
  if (!visibleReviews)
    return <ReloadSection id="reviews" message="Отзывы временно недоступны." />;
  if (!visibleReviews.length) return null;
  return (
    <ReviewsCarousel
      key={productSlug ?? 'all'}
      reviews={visibleReviews}
      productName={productSlug ? visibleReviews[0].productName : undefined}
    />
  );
}
