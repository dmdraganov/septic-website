import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import {
  and,
  asc,
  count,
  eq,
  gte,
  inArray,
  isNotNull,
  lt,
  sql,
} from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  equipmentTable,
  manualContactsTable,
  requestEventsTable,
  requestsTable,
  requestTopicsTable,
  reviewsTable,
  visitsTable,
} from '@/shared/infra/db/schema';
import { moscowDate } from '../../domain/service-account';
import {
  parseOfficeDate,
  addDays,
  dayStart,
  officeDateRangeError,
} from '../../domain/office-date';
import { type Search } from '@/modules/service-account/domain/office-search';
import { requestFilters, overdue, unassigned } from './request-filters';
import { pendingConfirmation, clarifyVisit } from './visit-filters';
import { pastService } from './equipment.queries';
import { pendingReview } from './reviews.queries';
import { failedManual } from './notification-filters';
import { visitRows } from './visits.queries';

export function dashboardPeriod(search: Search, now = new Date()) {
  const today = moscowDate(now);
  const until = parseOfficeDate(search.to) ?? today;
  const from = parseOfficeDate(search.from) ?? addDays(until, -29);
  const dateError = officeDateRangeError(
    search.from,
    search.to,
    from,
    until,
    730
  );

  const rangeDays =
    Math.round(
      (dayStart(until).getTime() - dayStart(from).getTime()) / 86400000
    ) + 1;
  const grouped = rangeDays > 31;

  return { today, from, until, dateError, grouped };
}
export function officeDashboardResources(
  search: Search,
  actorId: number,
  now = new Date()
) {
  const { today, until, from, dateError, grouped } = dashboardPeriod(
    search,
    now
  );
  const filters = {
    from,
    to: until,
    topic: search.topic,
    source: search.source,
    assignee: search.assignee,
  };
  const dateGrouping = grouped ? 'week' : 'day';
  const bucket = sql<string>`to_char(date_trunc(${dateGrouping}, ${requestsTable.createdAt} at time zone 'Europe/Moscow'), 'YYYY-MM-DD')`;
  const cohort = dateError ? sql`false` : requestFilters(filters, actorId, now);
  const seven = addDays(today, 6);
  const weeks = addDays(today, 27);
  return {
    today,
    from,
    until,
    dateError,
    grouped,
    counts: settle(async () =>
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
      (select count(*)::int from ${manualContactsTable} where ${failedManual}) as failed`)
    ).then((value) => value?.rows[0] ?? null),
    visits: settle(async () => visitRows(today, today)),
    arrivals: settle(async () =>
      db
        .select({ day: bucket, source: requestsTable.source, total: count() })
        .from(requestsTable)
        .where(cohort)
        .groupBy(sql`1`, requestsTable.source)
        .orderBy(sql`1`)
    ),
    loadVisits: settle(async () =>
      visitRows(today, seven, undefined, 'workload')
    ),
    services: settle(async () =>
      db
        .select({ day: equipmentTable.nextServiceOn, total: count() })
        .from(equipmentTable)
        .where(
          and(
            gte(equipmentTable.nextServiceOn, today),
            lt(equipmentTable.nextServiceOn, addDays(weeks, 1))
          )
        )
        .groupBy(equipmentTable.nextServiceOn)
    ),
    contacts: settle(async () =>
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
        .where(cohort)
    ).then((value) => value?.[0] ?? null),
    purchases: settle(async () =>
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
        .groupBy(requestsTable.status)
    ),
    reasons: settle(async () =>
      db
        .select({ reason: requestsTable.closeReason, total: count() })
        .from(requestsTable)
        .where(
          and(
            dateError
              ? sql`false`
              : requestFilters(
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
        .groupBy(requestsTable.closeReason)
    ),
    nextVisit: settle(async () =>
      db
        .select({ startsAt: visitsTable.startsAt })
        .from(visitsTable)
        .where(
          and(
            gte(visitsTable.startsAt, dayStart(addDays(today, 1))),
            inArray(visitsTable.status, ['scheduled', 'confirmed'])
          )
        )
        .orderBy(asc(visitsTable.startsAt))
        .limit(1)
    ).then((value) => value?.[0]?.startsAt ?? null),
  };
}
export async function officeDashboard(
  search: Search,
  actorId: number,
  now = new Date()
) {
  const r = officeDashboardResources(search, actorId, now);
  const [
    counts,
    visits,
    arrivals,
    loadVisits,
    services,
    contacts,
    purchases,
    reasons,
    nextVisit,
  ] = await Promise.all([
    r.counts,
    r.visits,
    r.arrivals,
    r.loadVisits,
    r.services,
    r.contacts,
    r.purchases,
    r.reasons,
    r.nextVisit,
  ]);
  return {
    today: r.today,
    from: r.from,
    until: r.until,
    dateError: r.dateError,
    grouped: r.grouped,
    counts,
    visits,
    arrivals,
    loadVisits,
    services,
    contacts,
    purchases,
    reasons,
    nextVisit,
  };
}
async function settle<T>(query: () => PromiseLike<T>): Promise<T | null> {
  try {
    return await query();
  } catch (error) {
    logUnexpectedError('office.dashboard', error);
    return null;
  }
}
