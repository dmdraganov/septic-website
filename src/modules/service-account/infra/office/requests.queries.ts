import { and, asc, desc, eq, or, sql } from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  equipmentTable,
  manualContactsTable,
  productsTable,
  remindersTable,
  requestEventsTable,
  requestLinksTable,
  requestsTable,
  requestStatusHistoryTable,
  requestTopicsTable,
  reviewInvitesTable,
  reviewsTable,
  usersTable,
  visitsTable,
} from '@/shared/infra/db/schema';
import { normalizePhone } from '@/shared/domain/phone';
import { type Search } from '@/modules/service-account/domain/office-search';
import { requestFilters } from './request-filters';
import { totalRows, paginateOffice, rowTotal } from './pagination';
import { phoneDigits } from './search-sql';
import { equipmentModel, equipmentPhone } from './equipment.queries';

export async function requestList(search: Search, actorId: number) {
  const now = new Date();
  const where = requestFilters(search, actorId, now);
  const sort =
    search.sort === 'oldest'
      ? [asc(requestsTable.createdAt), asc(requestsTable.id)]
      : search.view === 'overdue' && search.sort !== 'newest'
        ? [asc(requestsTable.nextContactAt), asc(requestsTable.id)]
        : [desc(requestsTable.createdAt), desc(requestsTable.id)];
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
      .orderBy(...sort)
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
    .where(eq(requestsTable.id, id));
  return row ?? null;
}

type Request = typeof requestsTable.$inferSelect;

export function requestVisits(id: number) {
  return db
    .select()
    .from(visitsTable)
    .where(eq(visitsTable.requestId, id))
    .orderBy(desc(visitsTable.startsAt));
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

export async function requestRelations(request: Request) {
  const { id, address, locality } = request;
  const normalized = normalizePhone(request.phone);
  const [links, candidates] = await Promise.all([
    db
      .select()
      .from(requestLinksTable)
      .where(
        or(
          eq(requestLinksTable.requestId, id),
          eq(requestLinksTable.relatedId, id)
        )
      ),
    address && normalized
      ? db
          .select({ id: requestsTable.id, name: requestsTable.name })
          .from(requestsTable)
          .where(
            and(
              sql`${requestsTable.id} <> ${id}`,
              eq(phoneDigits(requestsTable.phone), normalized.slice(-10)),
              sql`regexp_replace(translate(lower(${requestsTable.address}), 'ё', 'е'), '[^[:alnum:]]+', '', 'g') = regexp_replace(translate(lower(${address}), 'ё', 'е'), '[^[:alnum:]]+', '', 'g')`,
              sql`regexp_replace(translate(lower(${requestsTable.locality}), 'ё', 'е'), '[^[:alnum:]]+', '', 'g') = regexp_replace(translate(lower(${locality}), 'ё', 'е'), '[^[:alnum:]]+', '', 'g')`
            )
          )
          .limit(20)
      : [],
  ]);
  return { links, candidates };
}

export function requestEquipment(request: Request) {
  const normalized = normalizePhone(request.phone);
  return db
    .select({
      id: equipmentTable.id,
      name: equipmentModel,
      address: equipmentTable.address,
    })
    .from(equipmentTable)
    .leftJoin(productsTable, eq(productsTable.id, equipmentTable.productId))
    .leftJoin(
      requestsTable,
      eq(requestsTable.id, equipmentTable.purchaseRequestId)
    )
    .where(
      request.userId
        ? eq(equipmentTable.userId, request.userId)
        : normalized
          ? eq(phoneDigits(equipmentPhone), normalized.slice(-10))
          : sql`false`
    );
}

export async function requestNotifications(id: number) {
  const [notices, manual] = await Promise.all([
    db
      .select()
      .from(remindersTable)
      .where(eq(remindersTable.requestId, id))
      .orderBy(desc(remindersTable.id)),
    db
      .select()
      .from(manualContactsTable)
      .where(eq(manualContactsTable.requestId, id))
      .orderBy(desc(manualContactsTable.id)),
  ]);
  return { notices, manual };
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
