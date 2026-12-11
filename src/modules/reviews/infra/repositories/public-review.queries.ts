import { and, eq, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  reviewPublicationDocumentsTable,
  reviewsTable,
} from '@/shared/infra/db/schema';
import { reviewConsentVersion } from '../../domain/review-consent';

const publicationDocument = sql`exists (
  select 1 from ${reviewPublicationDocumentsTable}
  where ${reviewPublicationDocumentsTable.id} = ${reviewsTable.publicationConsentDocumentId}
    and ${reviewPublicationDocumentsTable.publishedAt} is not null
)`;

const namedPublicationConsent = and(
  isNotNull(reviewsTable.publicationConsentAt),
  eq(reviewsTable.publicationConsentVersion, reviewConsentVersion),
  publicationDocument,
  sql`${reviewsTable.publicationConsent}->'author'->'showName' = 'true'::jsonb`,
  sql`${reviewsTable.publicationConsent}->'author'->'showPhoto' = 'true'::jsonb`
);

export const confirmedPublicationConsent = sql<boolean>`(${and(
  namedPublicationConsent,
  isNull(reviewsTable.publicationRevokedAt)
)}) is true`;

export const canPublishReview = sql<boolean>`(${and(
  confirmedPublicationConsent,
  sql`${reviewsTable.name} ~ '[^[:space:]]'`,
  sql`${reviewsTable.publicationConsent}->>'publicationHold' is null`
)}) is true`;

export const readyForPublication = and(
  eq(reviewsTable.status, 'accepted'),
  canPublishReview,
  isNull(reviewsTable.publishedAt)
);

export const publicReview = and(
  eq(reviewsTable.status, 'accepted'),
  or(
    canPublishReview,
    and(
      eq(reviewsTable.isExample, true),
      isNull(reviewsTable.publicationConsent),
      isNull(reviewsTable.publicationRevokedAt)
    )
  ),
  isNotNull(reviewsTable.publishedAt)
);

export async function hasPublicReviewAvatar(path: string) {
  const [review] = await db
    .select({ id: reviewsTable.id })
    .from(reviewsTable)
    .where(
      and(
        eq(reviewsTable.avatarPath, path),
        publicReview,
        sql`(${reviewsTable.publicationConsent} is null or ${reviewsTable.publicationConsent}->'author'->>'showPhoto' = 'true')`
      )
    )
    .limit(1);
  return Boolean(review);
}
