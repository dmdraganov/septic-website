import {
  and,
  count,
  desc,
  eq,
  getColumns,
  isNotNull,
  isNull,
  lt,
} from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  manualContactsTable,
  remindersTable,
  serviceWorkerTable,
} from '@/shared/infra/db/schema';
import { type Search } from '@/modules/service-account/domain/office-search';
import { totalRows, paginateOffice, rowTotal } from './pagination';
import { failedManual, pendingManual } from './notification-filters';

export async function notificationRows(search: Search, now = new Date()) {
  const failed = search.view === 'failed';
  const failedDelivery =
    search.delivery === 'failed' || (search.delivery === undefined && failed);
  const manualRows = (limit: number, offset: number) =>
    db
      .select({
        ...getColumns(manualContactsTable),
        total: totalRows,
      })
      .from(manualContactsTable)
      .where(failed ? failedManual : pendingManual)
      .orderBy(desc(manualContactsTable.id))
      .limit(limit)
      .offset(offset);
  const queueRows = (limit: number, offset: number) =>
    db
      .select({
        ...getColumns(remindersTable),
        total: totalRows,
      })
      .from(remindersTable)
      .where(failedDelivery ? isNotNull(remindersTable.failedAt) : undefined)
      .orderBy(desc(remindersTable.id))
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
      .where(
        and(
          isNull(remindersTable.sentAt),
          isNull(remindersTable.failedAt),
          isNull(remindersTable.cancelledAt),
          lt(remindersTable.availableAt, new Date(now.getTime() - 10 * 60_000))
        )
      ),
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
