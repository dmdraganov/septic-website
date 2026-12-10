import {
  and,
  asc,
  count,
  desc,
  eq,
  getColumns,
  inArray,
  isNotNull,
  isNull,
  lt,
  or,
  sql,
} from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  manualContactsTable,
  equipmentTable,
  remindersTable,
  requestsTable,
  rolesTable,
  serviceWorkerTable,
  visitsTable,
  usersTable,
} from '@/shared/infra/db/schema';
import { type Search } from '@/shared/domain/office-search';
import {
  totalRows,
  paginateOffice,
  rowTotal,
} from '@/shared/infra/db/office-pagination';
import { failedManual, pendingManual } from './notification-filters';
import { staffRoles } from '@/shared/domain/office-operation';

function overdueDelivery(now: Date) {
  return and(
    isNull(remindersTable.sentAt),
    isNull(remindersTable.failedAt),
    isNull(remindersTable.cancelledAt),
    lt(remindersTable.availableAt, new Date(now.getTime() - 10 * 60_000))
  );
}

export function notificationContacts(search: Search) {
  const eventAt =
    sql<Date | null>`coalesce(${visitsTable.startsAt}, (${manualContactsTable.serviceOn} + time '09:00') at time zone 'Europe/Moscow')`.mapWith(
      visitsTable.startsAt
    );
  const dueAt =
    sql<Date | null>`coalesce(${manualContactsTable.retryAt}, ${eventAt})`.mapWith(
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
        retryAssignee: sql<
          string | null
        >`case when ${rolesTable.name} is not null then coalesce(${usersTable.name}, ${usersTable.email}) end`,
        dueAt,
        eventAt,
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
      .leftJoin(
        usersTable,
        eq(usersTable.id, manualContactsTable.retryAssigneeId)
      )
      .leftJoin(
        rolesTable,
        and(
          eq(rolesTable.id, usersTable.roleId),
          inArray(rolesTable.name, staffRoles)
        )
      )
      .where(search.view === 'failed' ? failedManual : pendingManual)
      .orderBy(...sort)
      .limit(limit)
      .offset(offset);
  return paginateOffice(search, manualRows, rowTotal);
}

export function notificationDeliveries(search: Search, now: Date) {
  const overdue = search.delivery === 'overdue';
  const deadlineOrder = search.sort === 'delivery-desc' ? desc : asc;
  const sort =
    search.sort === 'oldest'
      ? [asc(remindersTable.id)]
      : overdue && search.sort !== 'newest'
        ? [deadlineOrder(remindersTable.availableAt), desc(remindersTable.id)]
        : [desc(remindersTable.id)];
  const queueRows = (limit: number, offset: number) =>
    db
      .select({
        ...getColumns(remindersTable),
        contactTask: {
          id: manualContactsTable.id,
          reason: manualContactsTable.reason,
        },
        isOverdue: sql<boolean>`${overdueDelivery(now)}`,
        total: totalRows,
      })
      .from(remindersTable)
      .leftJoin(
        manualContactsTable,
        and(
          isNotNull(remindersTable.failedAt),
          isNull(manualContactsTable.resolvedAt),
          or(
            and(
              eq(manualContactsTable.visitId, remindersTable.visitId),
              eq(manualContactsTable.visitVersion, remindersTable.visitVersion)
            ),
            and(
              eq(manualContactsTable.equipmentId, remindersTable.equipmentId),
              eq(
                manualContactsTable.serviceOn,
                sql`(${remindersTable.eventAt} at time zone 'Europe/Moscow')::date`
              )
            )
          )
        )
      )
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
