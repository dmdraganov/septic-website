import {
  and,
  asc,
  count,
  desc,
  eq,
  getColumns,
  isNotNull,
  isNull,
  lt,
  sql,
} from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  manualContactsTable,
  equipmentTable,
  remindersTable,
  requestsTable,
  serviceWorkerTable,
  visitsTable,
} from '@/shared/infra/db/schema';
import { type Search } from '@/modules/service-account/domain/office-search';
import { totalRows, paginateOffice, rowTotal } from './pagination';
import { failedManual, pendingManual } from './notification-filters';

function overdueDelivery(now: Date) {
  return and(
    isNull(remindersTable.sentAt),
    isNull(remindersTable.failedAt),
    isNull(remindersTable.cancelledAt),
    lt(remindersTable.availableAt, new Date(now.getTime() - 10 * 60_000))
  );
}

export function notificationContacts(search: Search) {
  const dueAt =
    sql<Date | null>`coalesce(${visitsTable.startsAt}, (${manualContactsTable.serviceOn} + time '09:00') at time zone 'Europe/Moscow')`.mapWith(
      visitsTable.startsAt
    );
  const sort =
    search.sort === 'newest'
      ? [desc(manualContactsTable.id)]
      : [asc(dueAt), desc(manualContactsTable.id)];
  const manualRows = (limit: number, offset: number) =>
    db
      .select({
        ...getColumns(manualContactsTable),
        customer: sql<
          string | null
        >`coalesce(${requestsTable.name}, ${equipmentTable.customerName})`,
        phone: sql<
          string | null
        >`coalesce(${requestsTable.phone}, ${equipmentTable.contactPhone})`,
        dueAt,
        total: totalRows,
      })
      .from(manualContactsTable)
      .leftJoin(
        requestsTable,
        eq(requestsTable.id, manualContactsTable.requestId)
      )
      .leftJoin(
        equipmentTable,
        eq(equipmentTable.id, manualContactsTable.equipmentId)
      )
      .leftJoin(visitsTable, eq(visitsTable.id, manualContactsTable.visitId))
      .where(search.view === 'failed' ? failedManual : pendingManual)
      .orderBy(...sort)
      .limit(limit)
      .offset(offset);
  return paginateOffice(search, manualRows, rowTotal);
}

export function notificationDeliveries(search: Search, now: Date) {
  const overdue = search.delivery === 'overdue';
  const sort =
    search.sort === 'oldest'
      ? [asc(remindersTable.id)]
      : overdue && search.sort !== 'newest'
        ? [asc(remindersTable.availableAt), desc(remindersTable.id)]
        : [desc(remindersTable.id)];
  const queueRows = (limit: number, offset: number) =>
    db
      .select({
        ...getColumns(remindersTable),
        isOverdue: sql<boolean>`${overdueDelivery(now)}`,
        total: totalRows,
      })
      .from(remindersTable)
      .where(
        overdue
          ? overdueDelivery(now)
          : search.delivery === 'failed'
            ? isNotNull(remindersTable.failedAt)
            : undefined
      )
      .orderBy(...sort)
      .limit(limit)
      .offset(offset);
  return paginateOffice(search, queueRows, rowTotal);
}

export async function notificationQueueHealth(now: Date) {
  const [[worker], [pending]] = await Promise.all([
    db
      .select()
      .from(serviceWorkerTable)
      .where(eq(serviceWorkerTable.name, 'reminders')),
    db
      .select({ count: count() })
      .from(remindersTable)
      .where(overdueDelivery(now)),
  ]);
  return {
    worker,
    pending: pending.count,
    workerLate:
      !worker || now.getTime() - worker.lastSuccessAt.getTime() > 15 * 60_000,
  };
}
