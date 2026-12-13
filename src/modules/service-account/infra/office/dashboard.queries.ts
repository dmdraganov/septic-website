import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { and, count, eq, isNotNull, sql } from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  requestEventsTable,
  requestsTable,
  requestTopicsTable,
  reviewsTable,
} from '@/shared/infra/db/schema';
import { moscowDate } from '../../domain/service-account';
import {
  parseOfficeDate,
  addDays,
  dayStart,
  officeDateRangeError,
} from '../../domain/office-date';
import { type Search } from '@/shared/domain/office-search';
import { requestFilters, overdue, unassigned } from './request-filters';
import { pendingReview } from './reviews.queries';

export const defaultDashboardDays = 30;

function dashboardPeriod(search: Search, now = new Date()) {
  const today = moscowDate(now);
  const until = parseOfficeDate(search.to) ?? today;
  const from =
    parseOfficeDate(search.from) ?? addDays(until, 1 - defaultDashboardDays);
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
        reviews: number;
      }>(sql`select
      (select count(*)::int from ${requestsTable} where ${overdue(now)}) as overdue,
      (select count(*)::int from ${requestsTable} where ${unassigned}) as unassigned,
      (select count(*)::int from ${reviewsTable} where ${pendingReview}) as reviews`)
    ).then((value) => value?.rows[0] ?? null),
    arrivals: settle(async () =>
      db
        .select({ day: bucket, source: requestsTable.source, total: count() })
        .from(requestsTable)
        .where(cohort)
        .groupBy(sql`1`, requestsTable.source)
        .orderBy(sql`1`)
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
  };
}
export async function officeDashboard(
  search: Search,
  actorId: number,
  now = new Date()
) {
  const r = officeDashboardResources(search, actorId, now);
  const [counts, arrivals, contacts, purchases, reasons] = await Promise.all([
    r.counts,
    r.arrivals,
    r.contacts,
    r.purchases,
    r.reasons,
  ]);
  return {
    today: r.today,
    from: r.from,
    until: r.until,
    dateError: r.dateError,
    grouped: r.grouped,
    counts,
    arrivals,
    contacts,
    purchases,
    reasons,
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
