import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  productsTable,
  requestsTable,
  reviewsTable,
} from '@/shared/infra/db/schema';
import { integer, type Search } from '@/shared/domain/office-search';
import {
  totalRows,
  paginateOffice,
  rowTotal,
} from '@/shared/infra/db/office-pagination';

import { escapeSearch } from './search-sql';
import {
  canPublishReview,
  confirmedPublicationConsent,
  publicReview,
  readyForPublication,
} from '@/modules/reviews/infra/repositories/public-review.queries';

export const pendingReview = eq(reviewsTable.status, 'new');

function reviewSearch(search: Search) {
  const query = search.q?.trim();
  if (!query) return undefined;
  const requestId = integer(query?.replace(/^[№#]\s*/, ''));
  const needle = '%' + escapeSearch(query) + '%';
  return or(
    ilike(reviewsTable.name, needle),
    ilike(reviewsTable.text, needle),
    requestId ? eq(reviewsTable.requestId, requestId) : undefined
  );
}

export async function reviewCounts(search: Search, admin: boolean) {
  const [counts] = await db
    .select({
      all: sql<number>`count(*)::int`,
      pending: sql<number>`count(*) filter (where ${pendingReview})::int`,
      ready: admin
        ? sql<number>`count(*) filter (where ${readyForPublication})::int`
        : sql<null>`null`,
    })
    .from(reviewsTable)
    .innerJoin(requestsTable, eq(requestsTable.id, reviewsTable.requestId))
    .where(reviewSearch(search));
  return counts;
}

export function reviewRows(search: Search, id?: string) {
  const moderation = search.moderation;
  const direction = search.sort === 'oldest' ? asc : desc;
  const load = (limit: number, offset: number) =>
    db
      .select({
        id: reviewsTable.id,
        name: reviewsTable.name,
        text: reviewsTable.text,
        status: reviewsTable.status,
        avatar: reviewsTable.avatarPath,
        userId: reviewsTable.userId,
        requestId: reviewsTable.requestId,
        createdAt: reviewsTable.createdAt,
        consentAt: reviewsTable.publicationConsentAt,
        revokedAt: reviewsTable.publicationRevokedAt,
        consentVersion: reviewsTable.publicationConsentVersion,
        canPublish: canPublishReview,
        hasConsent: confirmedPublicationConsent,
        publicationConsent: reviewsTable.publicationConsent,
        publicationDocumentId: reviewsTable.publicationConsentDocumentId,
        model: productsTable.name,
        total: totalRows,
        publishedAt: reviewsTable.publishedAt,
        publicPublishedAt:
          sql`case when ${publicReview} then ${reviewsTable.publishedAt} end`.mapWith(
            reviewsTable.publishedAt
          ),
      })
      .from(reviewsTable)
      .innerJoin(requestsTable, eq(requestsTable.id, reviewsTable.requestId))
      .leftJoin(productsTable, eq(productsTable.id, requestsTable.productId))
      .where(
        id
          ? eq(reviewsTable.id, id)
          : and(
              moderation === 'new' ||
                moderation === 'accepted' ||
                moderation === 'rejected'
                ? eq(reviewsTable.status, moderation)
                : undefined,
              search.publication === 'published'
                ? publicReview
                : search.publication === 'unpublished'
                  ? sql`(${publicReview}) is not true`
                  : search.publication === 'ready'
                    ? readyForPublication
                    : undefined,
              reviewSearch(search)
            )
      )
      .orderBy(direction(reviewsTable.createdAt), direction(reviewsTable.id))
      .limit(limit)
      .offset(offset);
  return paginateOffice(search, load, rowTotal);
}
