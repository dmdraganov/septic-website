import { and, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { manualContactsTable, remindersTable } from '@/shared/infra/db/schema';

export const pendingManual = and(
  isNull(manualContactsTable.resolvedAt),
  or(
    isNotNull(manualContactsTable.retryAt),
    isNull(manualContactsTable.serviceOn),
    sql`${manualContactsTable.serviceOn} <= (now() at time zone 'Europe/Moscow')::date + 7`
  )
);

export const failedManual = and(
  pendingManual,
  sql`exists (
  select 1 from ${remindersTable} r
  where r.failed_at is not null and (
    (r.visit_id = ${manualContactsTable.visitId} and r.visit_version = ${manualContactsTable.visitVersion})
    or (r.equipment_id = ${manualContactsTable.equipmentId} and (r.event_at at time zone 'Europe/Moscow')::date = ${manualContactsTable.serviceOn})
  )
)`
);
