import { and, desc, eq } from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  productsTable,
  requestsTable,
  reviewsTable,
} from '@/shared/infra/db/schema';
import { type Search } from '@/modules/service-account/domain/office-search';
import { totalRows, paginateOffice, rowTotal } from './pagination';

export const pendingReview = eq(reviewsTable.status, 'new');

export function reviewRows(search: Search) {
  const filter = search.view;
  const focus = search.review;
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
        consentTokenHash: reviewsTable.consentTokenHash,
        model: productsTable.name,
        total: totalRows,
        publishedAt: reviewsTable.publishedAt,
      })
      .from(reviewsTable)
      .innerJoin(requestsTable, eq(requestsTable.id, reviewsTable.requestId))
      .leftJoin(productsTable, eq(productsTable.id, requestsTable.productId))
      .where(
        and(
          filter === 'new' && !focus ? pendingReview : undefined,
          focus && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(focus)
            ? eq(reviewsTable.id, focus)
            : undefined
        )
      )
      .orderBy(desc(reviewsTable.createdAt), desc(reviewsTable.id))
      .limit(limit)
      .offset(offset);
  return paginateOffice(search, load, rowTotal);
}
