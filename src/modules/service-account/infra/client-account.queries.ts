import { and, desc, eq, inArray, isNull, not, sql } from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  requestsTable,
  productsTable,
  requestStatusHistoryTable,
  requestTopicsTable,
  reviewsTable,
} from '@/shared/infra/db/schema';
import { publicReview } from '@/modules/reviews/infra/repositories/public-review.queries';
import {
  CLOSED_REQUEST_STATUSES,
  REQUEST_STATUSES,
} from '@/modules/requests/domain/request-status';
import type { ClientRequestFilter } from '../domain/service-account';

const closed = inArray(requestsTable.status, CLOSED_REQUEST_STATUSES);
const activeFirst = sql`case when ${closed} then 1 else 0 end`;
const activityDate = sql`case when ${closed}
  then coalesce(${requestsTable.closedAt}, ${requestsTable.performedOn}::timestamp at time zone 'Europe/Moscow', ${requestsTable.createdAt})
  else ${requestsTable.createdAt}
end`;
const clientOutcome = sql<string | null>`case ${requestsTable.status}
  when 'completed' then ${requestsTable.outcome}
  when 'cancelled' then ${requestsTable.clientClosureNote}
end`;

function requestFilter(filter: ClientRequestFilter) {
  if (filter === 'active') return not(closed);
  if (filter === 'closed') return closed;
}

export function getClientRequests(
  userId: number,
  filter: ClientRequestFilter = 'all'
) {
  return db
    .select({
      id: requestsTable.id,
      status: requestsTable.status,
      performedOn: requestsTable.performedOn,
      closedAt: requestsTable.closedAt,
      outcome: clientOutcome,
      createdAt: requestsTable.createdAt,
      topic: requestTopicsTable.name,
      locality: requestsTable.locality,
      address: requestsTable.address,
      phone: requestsTable.phone,
      text: requestsTable.text,
      model: productsTable.name,
      reviewId: reviewsTable.id,
    })
    .from(requestsTable)
    .innerJoin(
      requestTopicsTable,
      eq(requestsTable.topicId, requestTopicsTable.id)
    )
    .leftJoin(productsTable, eq(requestsTable.productId, productsTable.id))
    .leftJoin(reviewsTable, eq(reviewsTable.requestId, requestsTable.id))
    .where(and(eq(requestsTable.userId, userId), requestFilter(filter)))
    .orderBy(activeFirst, desc(activityDate), desc(requestsTable.id));
}

export function getClientRequestSummary(userId: number) {
  return db
    .select({
      id: requestsTable.id,
      status: requestsTable.status,
      createdAt: requestsTable.createdAt,
      topic: requestTopicsTable.name,
      locality: requestsTable.locality,
      outcome: clientOutcome,
      groupCount: sql<number>`count(*) over (partition by ${closed})`.mapWith(
        Number
      ),
    })
    .from(requestsTable)
    .innerJoin(
      requestTopicsTable,
      eq(requestsTable.topicId, requestTopicsTable.id)
    )
    .where(eq(requestsTable.userId, userId))
    .orderBy(activeFirst, desc(activityDate), desc(requestsTable.id))
    .limit(3);
}

export async function getClientReviewOpportunity(userId: number) {
  const [request] = await db
    .select({ id: requestsTable.id, topic: requestTopicsTable.name })
    .from(requestsTable)
    .innerJoin(
      requestTopicsTable,
      eq(requestsTable.topicId, requestTopicsTable.id)
    )
    .leftJoin(reviewsTable, eq(reviewsTable.requestId, requestsTable.id))
    .where(
      and(
        eq(requestsTable.userId, userId),
        eq(requestsTable.status, REQUEST_STATUSES.completed),
        isNull(reviewsTable.id)
      )
    )
    .orderBy(desc(requestsTable.createdAt), desc(requestsTable.id))
    .limit(1);
  return request ?? null;
}

export function getClientRequestHistory(
  userId: number,
  filter: ClientRequestFilter = 'all'
) {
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
    .where(and(eq(requestsTable.userId, userId), requestFilter(filter)))
    .orderBy(
      desc(requestStatusHistoryTable.changedAt),
      desc(requestStatusHistoryTable.id)
    );
}

export function getClientReviews(userId: number) {
  return db
    .select({
      id: reviewsTable.id,
      text: reviewsTable.text,
      status: reviewsTable.status,
      published: sql<boolean>`(${publicReview}) is true`,
      createdAt: reviewsTable.createdAt,
      requestId: requestsTable.id,
      requestTopic: requestTopicsTable.name,
    })
    .from(reviewsTable)
    .leftJoin(
      requestsTable,
      and(
        eq(requestsTable.id, reviewsTable.requestId),
        eq(requestsTable.userId, userId)
      )
    )
    .leftJoin(
      requestTopicsTable,
      eq(requestTopicsTable.id, requestsTable.topicId)
    )
    .where(eq(reviewsTable.userId, userId))
    .orderBy(desc(reviewsTable.createdAt));
}
