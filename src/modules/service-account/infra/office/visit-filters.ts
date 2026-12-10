import { and, eq, gt, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { visitsTable } from '@/shared/infra/db/schema';
import { activeVisitStatuses } from '../../domain/visit';

export const activeVisit = inArray(visitsTable.status, activeVisitStatuses);

export function overlapsVisit(start: Date, end: Date) {
  return and(lt(visitsTable.startsAt, end), gt(visitsTable.endsAt, start));
}

const scheduled = eq(visitsTable.status, 'scheduled');

const incompleteVisit = or(
  isNull(visitsTable.endsAt),
  isNull(visitsTable.address),
  isNull(visitsTable.contact),
  eq(visitsTable.address, ''),
  eq(visitsTable.contact, '')
);

export const pendingConfirmation = and(
  scheduled,
  sql`not (${incompleteVisit})`
);

export const clarifyVisit = and(scheduled, incompleteVisit);
