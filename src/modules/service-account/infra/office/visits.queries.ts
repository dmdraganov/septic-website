import {
  and,
  asc,
  eq,
  gte,
  gt,
  inArray,
  isNotNull,
  lt,
  ne,
  sql,
} from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  crewsTable,
  requestsTable,
  requestTopicsTable,
  visitStatus,
  visitsTable,
} from '@/shared/infra/db/schema';
import { dayStart, addDays } from '../../domain/office-date';
import { pendingConfirmation, clarifyVisit } from './visit-filters';
import { totalRows } from './pagination';

const activeVisit = inArray(visitsTable.status, ['scheduled', 'confirmed']);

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
        activeVisit,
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
  allDays = false,
  page?: { limit: number; offset: number }
) {
  const status = visitStatus.enumValues.find((value) => value === filter);
  const rows = db
    .select({
      visit: visitsTable,
      crew: crewsTable.name,
      topic: requestTopicsTable.name,
      customer: requestsTable.name,
      total: page ? totalRows : sql<number>`0`,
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
              ? activeVisit
              : filter === 'workload'
                ? and(
                    activeVisit,
                    isNotNull(visitsTable.crewId),
                    isNotNull(visitsTable.endsAt)
                  )
                : status
                  ? eq(visitsTable.status, status)
                  : undefined
      )
    )
    .orderBy(asc(visitsTable.startsAt), asc(visitsTable.id));
  return page ? rows.limit(page.limit).offset(page.offset) : rows;
}

export function crewRows() {
  return db.select().from(crewsTable).orderBy(asc(crewsTable.name));
}
