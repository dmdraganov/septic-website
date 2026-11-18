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

export async function notificationRows(search: Search, now = new Date()) {
  const failed = search.view === 'failed';
  const failedDelivery =
    search.delivery === 'failed' || (search.delivery === undefined && failed);
  const overdue = search.delivery === 'overdue';
  const dueAt =
    sql<Date | null>`coalesce(${visitsTable.startsAt}, (${manualContactsTable.serviceOn} + time '09:00') at time zone 'Europe/Moscow')`.mapWith(
      visitsTable.startsAt
    );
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
      .where(failed ? failedManual : pendingManual)
      .orderBy(asc(dueAt), desc(manualContactsTable.id))
      .limit(limit)
      .offset(offset);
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
          : failedDelivery
            ? isNotNull(remindersTable.failedAt)
            : undefined
      )
      .orderBy(
        overdue ? asc(remindersTable.availableAt) : desc(remindersTable.id),
        desc(remindersTable.id)
      )
      .limit(limit)
      .offset(offset);
  const [manual, queue, worker, pending] = await Promise.all([
    paginateOffice({ page: search.contactPage }, manualRows, rowTotal),
    paginateOffice(
      { page: search.deliveryPage ?? search.page },
      queueRows,
      rowTotal
    ),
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
    manual,
    queue,
    worker: worker[0],
    pending: pending[0].count,
    workerLate:
      !worker[0] ||
      now.getTime() - worker[0].lastSuccessAt.getTime() > 15 * 60_000,
  };
}
