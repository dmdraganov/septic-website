import { desc, eq, sql } from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  requestsTable,
  requestStatusHistoryTable,
  requestTopicsTable,
  reviewsTable,
} from '@/shared/infra/db/schema';
import { publicReview } from '@/modules/reviews/infra/repositories/public-review.queries';

export function getClientRequests(userId: number) {
  return db
    .select({
      id: requestsTable.id,
      status: requestsTable.status,
      performedOn: requestsTable.performedOn,
      outcome: requestsTable.outcome,
      createdAt: requestsTable.createdAt,
      topic: requestTopicsTable.name,
      code: requestTopicsTable.code,
      reviewId: reviewsTable.id,
    })
    .from(requestsTable)
    .innerJoin(
      requestTopicsTable,
      eq(requestsTable.topicId, requestTopicsTable.id)
    )
    .leftJoin(reviewsTable, eq(reviewsTable.requestId, requestsTable.id))
    .where(eq(requestsTable.userId, userId))
    .orderBy(desc(requestsTable.id));
}

export function getClientRequestHistory(userId: number) {
  return db
    .select({
      id: requestStatusHistoryTable.id,
      requestId: requestStatusHistoryTable.requestId,
      status: requestStatusHistoryTable.status,
      changedAt: requestStatusHistoryTable.changedAt,
    })
    .from(requestStatusHistoryTable)
    .innerJoin(
      requestsTable,
      eq(requestsTable.id, requestStatusHistoryTable.requestId)
    )
    .where(eq(requestsTable.userId, userId))
    .orderBy(desc(requestStatusHistoryTable.id));
}

export function getClientReviews(userId: number) {
  return db
    .select({
      id: reviewsTable.id,
      text: reviewsTable.text,
      status: reviewsTable.status,
      published: sql<boolean>`(${publicReview}) is true`,
      createdAt: reviewsTable.createdAt,
    })
    .from(reviewsTable)
    .where(eq(reviewsTable.userId, userId))
    .orderBy(desc(reviewsTable.createdAt));
}
