import { and, asc, eq, gte, gt, inArray, lt, ne, sql } from 'drizzle-orm';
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
  const status = visitStatus.enumValues.find((value) => value === filter);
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
              : status
                ? eq(visitsTable.status, status)
                : undefined
      )
    )
    .orderBy(asc(visitsTable.startsAt), asc(visitsTable.id));
}

export function crewRows() {
  return db.select().from(crewsTable).orderBy(asc(crewsTable.name));
}
