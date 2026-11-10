import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  getColumns,
  gt,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  notInArray,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  crewsTable,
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
  rolesTable,
  serviceAuditTable,
  serviceRecordsTable,
  serviceWorkerTable,
  usersTable,
  visitsTable,
} from '@/shared/infra/db/schema';
import { normalizePhone } from '@/shared/domain/phone';
import { moscowDate } from '../domain/service-account';
import { isoDay, parseOfficeDate } from '../domain/office-date';

export { isoDay } from '../domain/office-date';

export type Search = Record<string, string | string[] | undefined>;
export const value = (search: Search, key: string) =>
  typeof search[key] === 'string' ? search[key] : undefined;
export const integer = (text: string | undefined) =>
  text && /^\d{1,10}$/.test(text) && Number(text) <= 2147483647
    ? Number(text)
    : undefined;
export function officePage(search: Search, size = 30) {
  const page = Math.max(
    1,
    Math.min(integer(value(search, 'page')) ?? 1, 10000)
  );
  return { page, size, offset: (page - 1) * size };
}
export const dayStart = (day: string) => new Date(day + 'T00:00:00+03:00');
export function addDays(day: string, days: number) {
  const date = new Date(day + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export const sources = {
  site: 'Сайт',
  phone: 'Телефон',
  messenger: 'Мессенджер',
} as const;
export const requestLabels = {
  new: 'Новая',
  in_progress: 'В работе',
  scheduled: 'В работе',
  completed: 'Завершена',
  cancelled: 'Закрыта без результата',
} as const;
export const visitLabels = {
  scheduled: 'Ждёт подтверждения',
  confirmed: 'Подтверждён',
  completed: 'Выполнен',
  cancelled: 'Отменён',
  missed: 'Не состоялся',
} as const;

const open = notInArray(requestsTable.status, ['completed', 'cancelled']);
const pendingReview = eq(reviewsTable.status, 'new');
const pendingManual = and(
  isNull(manualContactsTable.resolvedAt),
  or(
    isNull(manualContactsTable.serviceOn),
    sql`${manualContactsTable.serviceOn} <= (now() at time zone 'Europe/Moscow')::date + 7`
  )
);
const failedManual = and(
  pendingManual,
  sql`exists (
  select 1 from ${remindersTable} r
  where r.failed_at is not null and (
    (r.visit_id = ${manualContactsTable.visitId} and r.visit_version = ${manualContactsTable.visitVersion})
    or (r.equipment_id = ${manualContactsTable.equipmentId} and (r.event_at at time zone 'Europe/Moscow')::date = ${manualContactsTable.serviceOn})
  )
)`
);
const scheduled = eq(visitsTable.status, 'scheduled');
const incompleteVisit = or(
  isNull(visitsTable.crewId),
  isNull(visitsTable.endsAt),
  isNull(visitsTable.address),
  isNull(visitsTable.contact)
);
const pendingConfirmation = and(scheduled, sql`not (${incompleteVisit})`);
const clarifyVisit = and(scheduled, incompleteVisit);

const pastService = (day: string) => lt(equipmentTable.nextServiceOn, day);
const unassigned = and(open, isNull(requestsTable.assigneeId));
const overdue = (now: Date) => and(open, lt(requestsTable.nextContactAt, now));

const equipmentModel = sql<string>`coalesce(${productsTable.name}, ${equipmentTable.externalModel}, 'Модель не указана')`;
const equipmentCustomer = sql<string>`coalesce(${requestsTable.name}, ${equipmentTable.customerName}, 'Клиент')`;
const equipmentPhone = sql<
  string | null
>`coalesce(${requestsTable.phone}, ${equipmentTable.contactPhone})`;
const escapeSearch = (text: string) => text.replace(/[\\%_]/g, '\\$&');
const phoneDigits = (phone: typeof requestsTable.phone | SQL) =>
  sql<string>`right(regexp_replace(${phone}, '[^0-9]', '', 'g'), 10)`;

export function requestFilters(search: Search, actorId: number, now: Date) {
  const query = value(search, 'q')?.trim().slice(0, 100);
  const source = value(search, 'source');
  const topic = integer(value(search, 'topic'));
  const assignee = integer(value(search, 'assignee'));
  const tab = value(search, 'view');
  const status = value(search, 'status');
  const from = isoDay(value(search, 'from'));
  const to = isoDay(value(search, 'to'));
  const closedFrom = isoDay(value(search, 'closedFrom'));
  const closedTo = isoDay(value(search, 'closedTo'));
  const reason = value(search, 'reason');
  const contactRecorded = sql`exists (select 1 from ${requestEventsTable} where ${requestEventsTable.requestId} = ${requestsTable.id} and ${requestEventsTable.kind} = 'contact')`;
  const filters: (SQL | undefined)[] = [
    tab === 'confirmed-purchase'
      ? sql`exists (select 1 from ${equipmentTable} where ${equipmentTable.purchaseRequestId} = ${requestsTable.id})`
      : undefined,
    tab === 'uncontacted'
      ? sql`not ${contactRecorded}`
      : tab === 'contacted'
        ? contactRecorded
        : undefined,
    tab === 'unassigned'
      ? unassigned
      : tab === 'overdue'
        ? overdue(now)
        : tab === 'mine'
          ? and(open, eq(requestsTable.assigneeId, actorId))
          : undefined,
    status === 'open'
      ? open
      : status && Object.hasOwn(requestLabels, status)
        ? eq(requestsTable.status, status as keyof typeof requestLabels)
        : undefined,
    source && Object.hasOwn(sources, source)
      ? eq(requestsTable.source, source)
      : undefined,
    assignee ? eq(requestsTable.assigneeId, assignee) : undefined,
    topic ? eq(requestsTable.topicId, topic) : undefined,
    from ? gte(requestsTable.createdAt, dayStart(from)) : undefined,
    to ? lt(requestsTable.createdAt, dayStart(addDays(to, 1))) : undefined,
    closedFrom ? gte(requestsTable.closedAt, dayStart(closedFrom)) : undefined,
    closedTo
      ? lt(requestsTable.closedAt, dayStart(addDays(closedTo, 1)))
      : undefined,
    reason ? eq(requestsTable.closeReason, reason) : undefined,
  ];
  if (query) {
    const requestId = integer(query.replace(/^№\s*/, ''));
    const digits = query.replace(/\D/g, '');
    filters.push(
      or(
        requestId ? eq(requestsTable.id, requestId) : undefined,
        /^[+\d\s().-]+$/.test(query) && digits.length >= 3
          ? ilike(phoneDigits(requestsTable.phone), `%${digits.slice(-10)}%`)
          : undefined,
        ilike(
          sql`concat_ws(' ', ${requestsTable.locality}, ${requestsTable.address})`,
          `%${escapeSearch(query)}%`
        )
      )
    );
  }
  return and(...filters);
}

export function staffDirectory() {
  return db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
    })
    .from(usersTable)
    .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
    .where(inArray(rolesTable.name, ['manager', 'admin']))
    .orderBy(asc(usersTable.name), asc(usersTable.id));
}

export function requestTopics() {
  return db
    .select()
    .from(requestTopicsTable)
    .orderBy(asc(requestTopicsTable.id));
}

export async function requestList(search: Search, actorId: number) {
  const requestedPage = Math.max(
    1,
    Math.min(integer(value(search, 'page')) ?? 1, 10000)
  );
  const now = new Date();
  const where = requestFilters(search, actorId, now);
  const sort =
    value(search, 'view') === 'overdue'
      ? [asc(requestsTable.nextContactAt), asc(requestsTable.id)]
      : [desc(requestsTable.createdAt), desc(requestsTable.id)];
  const pageSize = 30;
  const fetchPage = (page: number) =>
    db
      .select({
        request: requestsTable,
        topic: requestTopicsTable.name,
        assignee: usersTable.name,
        assigneeEmail: usersTable.email,
      })
      .from(requestsTable)
      .innerJoin(
        requestTopicsTable,
        eq(requestTopicsTable.id, requestsTable.topicId)
      )
      .leftJoin(usersTable, eq(usersTable.id, requestsTable.assigneeId))
      .where(where)
      .orderBy(...sort)
      .limit(pageSize)
      .offset((page - 1) * pageSize);
  const [rows, totals] = await Promise.all([
    fetchPage(requestedPage),
    db.select({ count: count() }).from(requestsTable).where(where),
  ]);
  const total = totals[0].count;
  const page = Math.min(
    requestedPage,
    Math.max(1, Math.ceil(total / pageSize))
  );
  return {
    rows: total && page !== requestedPage ? await fetchPage(page) : rows,
    total,
    page,
    pageSize,
    now,
  };
}

export function crewBusyIntervals(
  day: string,
  crewId: number,
  visitId?: number,
  endDay = day
) {
  return db
    .select({
      id: visitsTable.id,
      startsAt: visitsTable.startsAt,
      endsAt: visitsTable.endsAt,
    })
    .from(visitsTable)
    .where(
      and(
        eq(visitsTable.crewId, crewId),
        inArray(visitsTable.status, ['scheduled', 'confirmed']),
        lt(visitsTable.startsAt, dayStart(addDays(endDay, 1))),
        gt(visitsTable.endsAt, dayStart(day)),
        visitId ? ne(visitsTable.id, visitId) : undefined
      )
    )
    .orderBy(asc(visitsTable.startsAt), asc(visitsTable.id));
}

export function visitRows(
  from: string,
  to: string,
  crew?: number,
  filter?: string,
  allDays = false
) {
  return db
    .select({
      visit: visitsTable,
      crew: crewsTable.name,
      topic: requestTopicsTable.name,
      customer: requestsTable.name,
    })
    .from(visitsTable)
    .innerJoin(requestsTable, eq(requestsTable.id, visitsTable.requestId))
    .innerJoin(
      requestTopicsTable,
      eq(requestsTable.topicId, requestTopicsTable.id)
    )
    .leftJoin(crewsTable, eq(crewsTable.id, visitsTable.crewId))
    .where(
      and(
        allDays
          ? undefined
          : lt(visitsTable.startsAt, dayStart(addDays(to, 1))),
        allDays
          ? undefined
          : filter === 'pending'
            ? gte(visitsTable.startsAt, dayStart(from))
            : gte(
                sql`coalesce(${visitsTable.endsAt} - interval '1 millisecond', ${visitsTable.startsAt})`,
                dayStart(from)
              ),
        crew ? eq(visitsTable.crewId, crew) : undefined,
        filter === 'pending'
          ? pendingConfirmation
          : filter === 'clarify'
            ? clarifyVisit
            : filter === 'active'
              ? inArray(visitsTable.status, ['scheduled', 'confirmed'])
              : filter && Object.hasOwn(visitLabels, filter)
                ? eq(visitsTable.status, filter as keyof typeof visitLabels)
                : undefined
      )
    )
    .orderBy(asc(visitsTable.startsAt), asc(visitsTable.id));
}

export function crewRows() {
  return db.select().from(crewsTable).orderBy(asc(crewsTable.name));
}

export function productOptions() {
  return db
    .select({ id: productsTable.id, name: productsTable.name })
    .from(productsTable)
    .where(isNotNull(productsTable.publishedAt))
    .orderBy(asc(productsTable.name));
}

export async function requestDetail(id: number) {
  const [row] = await db
    .select({
      request: requestsTable,
      topic: requestTopicsTable.name,
      topicCode: requestTopicsTable.code,
    })
    .from(requestsTable)
    .innerJoin(
      requestTopicsTable,
      eq(requestTopicsTable.id, requestsTable.topicId)
    )
    .where(eq(requestsTable.id, id));
  if (!row) return null;
  const { request } = row;
  const normalized = normalizePhone(request.phone);
  const [
    visits,
    events,
    history,
    links,
    candidates,
    equipment,
    notices,
    manual,
    invites,
    review,
  ] = await Promise.all([
    db
      .select({ visit: visitsTable, crew: crewsTable.name })
      .from(visitsTable)
      .leftJoin(crewsTable, eq(crewsTable.id, visitsTable.crewId))
      .where(eq(visitsTable.requestId, id))
      .orderBy(desc(visitsTable.startsAt)),
    db
      .select({ entry: requestEventsTable, actor: usersTable.name })
      .from(requestEventsTable)
      .leftJoin(usersTable, eq(usersTable.id, requestEventsTable.actorId))
      .where(eq(requestEventsTable.requestId, id))
      .orderBy(desc(requestEventsTable.createdAt), desc(requestEventsTable.id)),
    db
      .select({ entry: requestStatusHistoryTable, actor: usersTable.name })
      .from(requestStatusHistoryTable)
      .leftJoin(
        usersTable,
        eq(usersTable.id, requestStatusHistoryTable.changedBy)
      )
      .where(eq(requestStatusHistoryTable.requestId, id))
      .orderBy(desc(requestStatusHistoryTable.id)),
    db
      .select()
      .from(requestLinksTable)
      .where(
        or(
          eq(requestLinksTable.requestId, id),
          eq(requestLinksTable.relatedId, id)
        )
      ),
    request.address && normalized
      ? db
          .select({ id: requestsTable.id, name: requestsTable.name })
          .from(requestsTable)
          .where(
            and(
              sql`${requestsTable.id} <> ${id}`,
              eq(phoneDigits(requestsTable.phone), normalized.slice(-10)),
              sql`regexp_replace(translate(lower(${requestsTable.address}), 'ё', 'е'), '[^[:alnum:]]+', '', 'g') = regexp_replace(translate(lower(${request.address}), 'ё', 'е'), '[^[:alnum:]]+', '', 'g')`,
              sql`regexp_replace(translate(lower(${requestsTable.locality}), 'ё', 'е'), '[^[:alnum:]]+', '', 'g') = regexp_replace(translate(lower(${request.locality}), 'ё', 'е'), '[^[:alnum:]]+', '', 'g')`
            )
          )
          .limit(20)
      : [],
    db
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
          : and(
              normalized
                ? eq(phoneDigits(equipmentPhone), normalized.slice(-10))
                : sql`false`
            )
      ),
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
  return {
    ...row,
    visits,
    events,
    history,
    links,
    candidates,
    equipment,
    notices,
    manual,
    invites,
    review: review[0],
  };
}

export function equipmentRows(search: Search, paginated = false) {
  const from = isoDay(value(search, 'from'));
  const to = isoDay(value(search, 'to'));
  const customerId = integer(value(search, 'customer'));
  const filter = value(search, 'view');
  const rows = db
    .select({
      equipment: equipmentTable,
      product: equipmentModel,
      customer: equipmentCustomer,
      phone: equipmentPhone,
      total: sql<number>`count(*) over ()::int`,
    })
    .from(equipmentTable)
    .leftJoin(productsTable, eq(productsTable.id, equipmentTable.productId))
    .leftJoin(
      requestsTable,
      eq(requestsTable.id, equipmentTable.purchaseRequestId)
    )
    .where(
      and(
        filter === 'overdue' ? pastService(moscowDate()) : undefined,
        customerId ? eq(equipmentTable.userId, customerId) : undefined,
        from ? gte(equipmentTable.nextServiceOn, from) : undefined,
        to ? sql`${equipmentTable.nextServiceOn} <= ${to}` : undefined
      )
    )
    .orderBy(asc(equipmentTable.nextServiceOn), desc(equipmentTable.id));
  const paging = officePage(search);
  return paginated ? rows.limit(paging.size).offset(paging.offset) : rows;
}

export async function equipmentDetail(id: number) {
  const [row] = await db
    .select({
      equipment: equipmentTable,
      product: equipmentModel,
      customer: equipmentCustomer,
      phone: equipmentPhone,
    })
    .from(equipmentTable)
    .leftJoin(productsTable, eq(productsTable.id, equipmentTable.productId))
    .leftJoin(
      requestsTable,
      eq(requestsTable.id, equipmentTable.purchaseRequestId)
    )
    .where(eq(equipmentTable.id, id));
  if (!row) return null;
  const records = await db
    .select()
    .from(serviceRecordsTable)
    .where(eq(serviceRecordsTable.equipmentId, id))
    .orderBy(desc(serviceRecordsTable.performedOn));
  const tasks = await db
    .select()
    .from(manualContactsTable)
    .where(
      and(
        eq(manualContactsTable.equipmentId, id),
        isNull(manualContactsTable.resolvedAt)
      )
    )
    .orderBy(desc(manualContactsTable.id));
  return { ...row, records, tasks };
}

export async function clientList(search: Search, paginated = false) {
  const query = value(search, 'q')?.trim().slice(0, 100);
  const needle = query ? `%${escapeSearch(query)}%` : undefined;
  const accountId = integer(query?.replace(/^[№#]\s*/, ''));
  const digits = query?.replace(/\D/g, '') ?? '';
  const phone =
    query && /^[+\d\s().-]+$/.test(query) && digits.length >= 3
      ? ilike(phoneDigits(sql`${usersTable.phone}`), `%${digits.slice(-10)}%`)
      : undefined;
  const paging = officePage(search);
  return db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      phone: usersTable.phone,
      role: rolesTable.name,
      total: sql<number>`count(*) over ()::int`,
    })
    .from(usersTable)
    .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
    .where(
      needle
        ? or(
            ilike(usersTable.email, needle),
            ilike(usersTable.name, needle),
            ilike(usersTable.phone, needle),
            accountId ? eq(usersTable.id, accountId) : undefined,
            phone
          )
        : undefined
    )
    .orderBy(desc(usersTable.id))
    .limit(paginated ? paging.size : 100)
    .offset(paginated ? paging.offset : 0);
}

export async function clientDetail(id: number) {
  const [user] = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      phone: usersTable.phone,
      role: rolesTable.name,
    })
    .from(usersTable)
    .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
    .where(eq(usersTable.id, id));
  if (!user) return null;
  const [requests, equipment, records] = await Promise.all([
    db
      .select({
        id: requestsTable.id,
        status: requestsTable.status,
        topic: requestTopicsTable.name,
      })
      .from(requestsTable)
      .innerJoin(
        requestTopicsTable,
        eq(requestTopicsTable.id, requestsTable.topicId)
      )
      .where(eq(requestsTable.userId, id))
      .orderBy(desc(requestsTable.id)),
    equipmentRows({ customer: String(id) }),
    db
      .select()
      .from(serviceRecordsTable)
      .innerJoin(
        equipmentTable,
        eq(equipmentTable.id, serviceRecordsTable.equipmentId)
      )
      .where(eq(equipmentTable.userId, id))
      .orderBy(desc(serviceRecordsTable.performedOn)),
  ]);
  return { user, requests, equipment, records };
}

export function reviewRows(search: Search) {
  const paging = officePage(search);
  const filter = value(search, 'view');
  const focus = value(search, 'review');
  return db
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
      model: productsTable.name,
      total: sql<number>`count(*) over ()::int`,
      publishedAt: reviewsTable.publishedAt,
    })
    .from(reviewsTable)
    .innerJoin(requestsTable, eq(requestsTable.id, reviewsTable.requestId))
    .leftJoin(productsTable, eq(productsTable.id, requestsTable.productId))
    .where(
      and(
        filter === 'new' ? pendingReview : undefined,
        focus && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(focus)
          ? eq(reviewsTable.id, focus)
          : undefined
      )
    )
    .orderBy(desc(reviewsTable.createdAt), desc(reviewsTable.id))
    .limit(paging.size)
    .offset(paging.offset);
}

export function auditRows(search: Search) {
  const query = value(search, 'q')?.trim().slice(0, 100);
  const operation = value(search, 'operation')?.slice(0, 60);
  const paging = officePage(search);
  return db
    .select({
      entry: serviceAuditTable,
      actor: sql<
        string | null
      >`coalesce(${usersTable.name}, ${usersTable.email})`,
      total: sql<number>`count(*) over ()::int`,
    })
    .from(serviceAuditTable)
    .leftJoin(usersTable, eq(usersTable.id, serviceAuditTable.actorId))
    .where(
      and(
        operation ? eq(serviceAuditTable.operation, operation) : undefined,
        query
          ? or(
              eq(serviceAuditTable.targetId, query),
              ilike(usersTable.name, `%${escapeSearch(query)}%`),
              ilike(usersTable.email, `%${escapeSearch(query)}%`)
            )
          : undefined
      )
    )
    .orderBy(desc(serviceAuditTable.id))
    .limit(paging.size)
    .offset(paging.offset);
}

export async function notificationRows(search: Search, now = new Date()) {
  const failed = value(search, 'view') === 'failed';
  const paging = officePage(search);
  const [manual, queue, worker, pending] = await Promise.all([
    db
      .select({
        ...getColumns(manualContactsTable),
        total: sql<number>`count(*) over ()::int`,
      })
      .from(manualContactsTable)
      .where(failed ? failedManual : pendingManual)
      .orderBy(desc(manualContactsTable.id))
      .limit(paging.size)
      .offset(paging.offset),
    db
      .select({
        ...getColumns(remindersTable),
        total: sql<number>`count(*) over ()::int`,
      })
      .from(remindersTable)
      .where(failed ? isNotNull(remindersTable.failedAt) : undefined)
      .orderBy(desc(remindersTable.id))
      .limit(paging.size)
      .offset(paging.offset),
    db
      .select()
      .from(serviceWorkerTable)
      .where(eq(serviceWorkerTable.name, 'reminders')),
    db
      .select({ count: count() })
      .from(remindersTable)
      .where(
        and(
          isNull(remindersTable.sentAt),
          isNull(remindersTable.failedAt),
          isNull(remindersTable.cancelledAt),
          lt(remindersTable.availableAt, new Date(now.getTime() - 10 * 60_000))
        )
      ),
  ]);
  return {
    manual,
    queue,
    worker: worker[0],
    pending: pending[0].count,
    workerLate:
      !worker[0] ||
      now.getTime() - worker[0].lastSuccessAt.getTime() > 15 * 60_000,
  };
}

export async function officeDashboard(
  search: Search,
  actorId: number,
  now = new Date()
) {
  const today = moscowDate(now);
  const until = parseOfficeDate(value(search, 'to')) ?? today;
  const requestedFrom =
    parseOfficeDate(value(search, 'from')) ?? addDays(until, -29);
  const earliest = addDays(until, -729);
  const from =
    requestedFrom > until
      ? addDays(until, -29)
      : requestedFrom < earliest
        ? earliest
        : requestedFrom;
  const filters = {
    from,
    to: until,
    topic: value(search, 'topic'),
    source: value(search, 'source'),
    assignee: value(search, 'assignee'),
  };
  const rangeDays =
    Math.round(
      (dayStart(until).getTime() - dayStart(from).getTime()) / 86400000
    ) + 1;
  const grouped = rangeDays > 31;
  const dateGrouping = grouped ? 'week' : 'day';
  const bucket = sql<string>`to_char(date_trunc(${dateGrouping}, ${requestsTable.createdAt} at time zone 'Europe/Moscow'), 'YYYY-MM-DD')`;
  const cohort = requestFilters(filters, actorId, now);
  const seven = addDays(today, 6);
  const weeks = addDays(today, 27);
  const [
    counts,
    visits,
    arrivals,
    loadVisits,
    services,
    contacts,
    purchases,
    reasons,
  ] = await Promise.allSettled([
    db.execute<{
      overdue: number;
      unassigned: number;
      unconfirmed: number;
      clarify: number;
      service: number;
      reviews: number;
      failed: number;
    }>(sql`select
      (select count(*)::int from ${requestsTable} where ${overdue(now)}) as overdue,
      (select count(*)::int from ${requestsTable} where ${unassigned}) as unassigned,
      (select count(*)::int from ${visitsTable} where ${pendingConfirmation} and ${visitsTable.startsAt} >= ${dayStart(today).toISOString()}::timestamptz and ${visitsTable.startsAt} < ${dayStart(addDays(today, 1)).toISOString()}::timestamptz) as unconfirmed,
      (select count(*)::int from ${visitsTable} where ${clarifyVisit}) as clarify,
      (select count(*)::int from ${equipmentTable} where ${pastService(today)}) as service,
      (select count(*)::int from ${reviewsTable} where ${pendingReview}) as reviews,
      (select count(*)::int from ${manualContactsTable} where ${failedManual}) as failed`),
    visitRows(today, today),
    db
      .select({ day: bucket, source: requestsTable.source, total: count() })
      .from(requestsTable)
      .where(cohort)
      .groupBy(sql`1`, requestsTable.source)
      .orderBy(sql`1`),
    visitRows(today, seven),
    db
      .select({ day: equipmentTable.nextServiceOn, total: count() })
      .from(equipmentTable)
      .where(
        and(
          gte(equipmentTable.nextServiceOn, today),
          lt(equipmentTable.nextServiceOn, addDays(weeks, 1))
        )
      )
      .groupBy(equipmentTable.nextServiceOn),
    db
      .select({
        median: sql<
          number | null
        >`percentile_cont(0.5) within group (order by extract(epoch from (first_contact.at - ${requestsTable.createdAt}))/60)`,
        uncontacted: sql<number>`count(*) filter (where first_contact.at is null)::int`,
      })
      .from(requestsTable)
      .leftJoinLateral(
        db
          .select({
            at: sql<Date>`min(coalesce((${requestEventsTable.details}->>'contactAt')::timestamptz, ${requestEventsTable.createdAt}))`.as(
              'at'
            ),
          })
          .from(requestEventsTable)
          .where(
            and(
              eq(requestEventsTable.requestId, requestsTable.id),
              eq(requestEventsTable.kind, 'contact')
            )
          )
          .as('first_contact'),
        sql`true`
      )
      .where(cohort),
    db
      .select({
        status: requestsTable.status,
        total: count(),
        confirmed: sql<number>`count(*) filter (where exists (select 1 from ${equipmentTable} where ${equipmentTable.purchaseRequestId} = ${requestsTable.id}))::int`,
      })
      .from(requestsTable)
      .innerJoin(
        requestTopicsTable,
        eq(requestTopicsTable.id, requestsTable.topicId)
      )
      .where(and(cohort, eq(requestTopicsTable.code, 'purchase')))
      .groupBy(requestsTable.status),
    db
      .select({ reason: requestsTable.closeReason, total: count() })
      .from(requestsTable)
      .where(
        and(
          requestFilters(
            {
              ...filters,
              from: undefined,
              to: undefined,
              closedFrom: from,
              closedTo: until,
            },
            actorId,
            now
          ),
          eq(requestsTable.status, 'cancelled'),
          isNotNull(requestsTable.closeReason)
        )
      )
      .groupBy(requestsTable.closeReason),
  ]);
  function result<T>(query: PromiseSettledResult<T>) {
    return query.status === 'fulfilled' ? query.value : null;
  }
  return {
    today,
    from,
    until,
    grouped,
    counts: result(counts)?.rows[0] ?? null,
    visits: result(visits),
    arrivals: result(arrivals),
    loadVisits: result(loadVisits),
    services: result(services),
    contacts: result(contacts)?.[0] ?? null,
    purchases: result(purchases),
    reasons: result(reasons),
  };
}
