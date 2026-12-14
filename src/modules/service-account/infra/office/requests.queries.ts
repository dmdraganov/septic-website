import { and, asc, desc, eq, notInArray, sql } from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import { CLOSED_REQUEST_STATUSES } from '@/modules/requests/domain/request-status';
import { normalizeRequestQueueFilters } from '../../domain/office-request';
import {
  productsTable,
  requestEventsTable,
  requestsTable,
  requestStatusHistoryTable,
  requestTopicsTable,
  rolesTable,
  reviewInvitesTable,
  reviewsTable,
  usersTable,
} from '@/shared/infra/db/schema';
import { type Search } from '@/shared/domain/office-search';
import { exactRequestPhone, requestFilters } from './request-filters';
import {
  totalRows,
  paginateOffice,
  rowTotal,
} from '@/shared/infra/db/office-pagination';

export async function requestList(
  input: Search,
  actorId: number,
  now = new Date()
) {
  const search = normalizeRequestQueueFilters(input);
  const where = requestFilters(search, actorId, now);
  const overdueQueue = search.view === 'overdue';
  const defaultSort = overdueQueue ? 'contact-asc' : 'newest';
  const sort = search.sort || defaultSort;
  const contactDate = overdueQueue
    ? requestsTable.nextContactAt
    : sql`case when ${notInArray(requestsTable.status, [...CLOSED_REQUEST_STATUSES])}
        then ${requestsTable.nextContactAt} end`;
  const order = {
    newest: [desc(requestsTable.createdAt), desc(requestsTable.id)],
    oldest: [asc(requestsTable.createdAt), asc(requestsTable.id)],
    'contact-asc': [asc(contactDate), asc(requestsTable.id)],
    'contact-desc': [
      sql`${desc(contactDate)} nulls last`,
      asc(requestsTable.id),
    ],
    'closed-desc': [
      sql`${desc(requestsTable.closedAt)} nulls last`,
      desc(requestsTable.id),
    ],
    'closed-asc': [asc(requestsTable.closedAt), asc(requestsTable.id)],
  };
  const sorting = Object.hasOwn(order, sort)
    ? order[sort as keyof typeof order]
    : order[defaultSort];
  const fetchPage = (limit: number, offset: number) =>
    db
      .select({
        request: requestsTable,
        topic: requestTopicsTable.name,
        assignee: usersTable.name,
        assigneeEmail: usersTable.email,
        total: totalRows,
      })
      .from(requestsTable)
      .innerJoin(
        requestTopicsTable,
        eq(requestTopicsTable.id, requestsTable.topicId)
      )
      .leftJoin(usersTable, eq(usersTable.id, requestsTable.assigneeId))
      .where(where)
      .orderBy(...sorting)
      .limit(limit)
      .offset(offset);
  return { ...(await paginateOffice(search, fetchPage, rowTotal)), now };
}

export async function requestOverview(id: number) {
  const [row] = await db
    .select({
      request: requestsTable,
      topic: requestTopicsTable.name,
      topicCode: requestTopicsTable.code,
      productName: productsTable.name,
      account: {
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        phone: usersTable.phone,
      },
    })
    .from(requestsTable)
    .innerJoin(
      requestTopicsTable,
      eq(requestTopicsTable.id, requestsTable.topicId)
    )
    .leftJoin(usersTable, eq(usersTable.id, requestsTable.userId))
    .leftJoin(productsTable, eq(productsTable.id, requestsTable.productId))
    .where(eq(requestsTable.id, id));
  return row ?? null;
}

export async function manualRequestClient(clientId: number) {
  const [client] = await db
    .select({ name: usersTable.name, phone: usersTable.phone })
    .from(usersTable)
    .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
    .where(and(eq(usersTable.id, clientId), eq(rolesTable.name, 'user')));
  return client ?? null;
}

export function findOpenRequestsByPhone(normalizedRussianPhone: string) {
  return db
    .select({
      id: requestsTable.id,
      topic: requestTopicsTable.name,
      status: requestsTable.status,
      locality: requestsTable.locality,
      address: requestsTable.address,
      nextContactAt: requestsTable.nextContactAt,
      total: totalRows,
    })
    .from(requestsTable)
    .innerJoin(
      requestTopicsTable,
      eq(requestTopicsTable.id, requestsTable.topicId)
    )
    .where(
      and(
        notInArray(requestsTable.status, [...CLOSED_REQUEST_STATUSES]),
        exactRequestPhone(normalizedRussianPhone)
      )
    )
    .orderBy(desc(requestsTable.id))
    .limit(5);
}

export function requestEvents(id: number) {
  return db
    .select({ entry: requestEventsTable, actor: usersTable.name })
    .from(requestEventsTable)
    .leftJoin(usersTable, eq(usersTable.id, requestEventsTable.actorId))
    .where(eq(requestEventsTable.requestId, id))
    .orderBy(desc(requestEventsTable.createdAt), desc(requestEventsTable.id));
}

export function requestStatusHistory(id: number) {
  return db
    .select({ entry: requestStatusHistoryTable, actor: usersTable.name })
    .from(requestStatusHistoryTable)
    .leftJoin(
      usersTable,
      eq(usersTable.id, requestStatusHistoryTable.changedBy)
    )
    .where(eq(requestStatusHistoryTable.requestId, id))
    .orderBy(desc(requestStatusHistoryTable.id));
}

export async function requestReviewInvitation(id: number) {
  const [invites, [review]] = await Promise.all([
    db
      .select({
        id: reviewInvitesTable.id,
        consumedAt: reviewInvitesTable.consumedAt,
        expiresAt: reviewInvitesTable.expiresAt,
        revokedAt: reviewInvitesTable.revokedAt,
      })
      .from(reviewInvitesTable)
      .where(eq(reviewInvitesTable.requestId, id))
      .orderBy(desc(reviewInvitesTable.id)),
    db
      .select({ id: reviewsTable.id })
      .from(reviewsTable)
      .where(eq(reviewsTable.requestId, id))
      .limit(1),
  ]);
  return { invites, review };
}
