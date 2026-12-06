import { unstable_cache, updateTag } from 'next/cache';
import { publishedReviewRows } from '../application/review-publication';

const tag = 'public-reviews';

export const readPublicReviews = unstable_cache(
  (productSlug?: string) => publishedReviewRows(productSlug),
  ['public-reviews-with-author'],
  { tags: [tag] }
);

export function invalidatePublicReviews() {
  updateTag(tag);
}
