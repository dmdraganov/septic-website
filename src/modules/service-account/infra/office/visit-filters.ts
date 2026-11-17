import { and, eq, isNull, or, sql } from 'drizzle-orm';
import { visitsTable } from '@/shared/infra/db/schema';

const scheduled = eq(visitsTable.status, 'scheduled');

const incompleteVisit = or(
  isNull(visitsTable.crewId),
  isNull(visitsTable.endsAt),
  isNull(visitsTable.address),
  isNull(visitsTable.contact)
);

export const pendingConfirmation = and(
  scheduled,
  sql`not (${incompleteVisit})`
);

export const clarifyVisit = and(scheduled, incompleteVisit);
