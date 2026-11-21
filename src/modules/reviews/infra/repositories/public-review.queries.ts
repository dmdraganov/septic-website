import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import { reviewsTable } from '@/shared/infra/db/schema';

export const publicReview = and(
  eq(reviewsTable.status, 'accepted'),
  isNotNull(reviewsTable.publicationConsentAt),
  isNotNull(reviewsTable.publicationConsentVersion),
  isNull(reviewsTable.publicationRevokedAt),
  isNotNull(reviewsTable.publishedAt)
);

export async function hasPublicReviewAvatar(path: string) {
  const [review] = await db
    .select({ id: reviewsTable.id })
    .from(reviewsTable)
    .where(and(eq(reviewsTable.avatarPath, path), publicReview))
    .limit(1);
  return Boolean(review);
}
