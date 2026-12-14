import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { and, asc, count, eq, isNotNull, sql } from 'drizzle-orm';
import { rowTotal, totalRows } from '@/shared/infra/db/office-pagination';
import { db } from '@/shared/infra/db/db';
import {
  requestEventsTable,
  requestsTable,
  requestTopicsTable,
  reviewsTable,
  usersTable,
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
export const upcomingCalls = {
  view: 'mine',
  contactPeriod: 'upcoming-today',
  sort: 'contact-asc',
} as const;

async function dashboardTasks(actorId: number, now: Date) {
  const previewSize = 2;
  const requests = (
    where: ReturnType<typeof requestFilters>,
    byArrival = false
  ) =>
    settle(async () =>
      db
        .select({
          id: requestsTable.id,
          name: requestsTable.name,
          phone: requestsTable.phone,
          locality: requestsTable.locality,
          address: requestsTable.address,
          status: requestsTable.status,
          revision: requestsTable.revision,
          nextContactAt: requestsTable.nextContactAt,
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
        .orderBy(
          asc(
            byArrival ? requestsTable.createdAt : requestsTable.nextContactAt
          ),
          asc(requestsTable.id)
        )
        .limit(previewSize)
    );
  const [late, upcoming, free, reviews] = await Promise.all([
    requests(overdue(now)),
    requests(requestFilters(upcomingCalls, actorId, now)),
    requests(unassigned, true),
    settle(async () =>
      db
        .select({
          id: reviewsTable.id,
          name: reviewsTable.name,
          requestId: reviewsTable.requestId,
          createdAt: reviewsTable.createdAt,
          total: totalRows,
        })
        .from(reviewsTable)
        .where(pendingReview)
        .orderBy(asc(reviewsTable.createdAt), asc(reviewsTable.id))
        .limit(previewSize)
    ),
  ]);
  return {
    overdue: late && rowTotal(late),
    upcoming: upcoming && rowTotal(upcoming),
    unassigned: free && rowTotal(free),
    reviews: reviews && rowTotal(reviews),
    previews: { overdue: late, upcoming, unassigned: free, reviews },
    actorId,
    now,
  };
}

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
    counts: dashboardTasks(actorId, now),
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
          contacted: sql<number>`count(first_contact.at)::int`,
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
