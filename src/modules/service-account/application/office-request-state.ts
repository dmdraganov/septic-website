import { OfficeError, staffRoles } from '@/shared/domain/office-operation';
import { and, eq, inArray } from 'drizzle-orm';
import { type DbClient } from '@/shared/infra/db/db';
import {
  requestEventsTable,
  requestsTable,
  requestStatusHistoryTable,
  rolesTable,
  usersTable,
} from '@/shared/infra/db/schema';

export type RequestRow = typeof requestsTable.$inferSelect;
export interface RequestCommandContext {
  tx: DbClient;
  actorId: number;
  now: Date;
  request: RequestRow;
  topic: string;
}

export function checkRevision(actual: number, expected?: number) {
  if (expected !== undefined && actual !== expected)
    throw new OfficeError(
      'Запись изменена. Загрузите актуальные данные и проверьте заполненные поля.',
      true
    );
}

export function event(
  tx: DbClient,
  actorId: number,
  requestId: number,
  kind: string,
  text: string,
  details?: Record<string, unknown>
) {
  return tx
    .insert(requestEventsTable)
    .values({ actorId, requestId, kind, text, details });
}

export async function findStaffAssignee(tx: DbClient, userId: number) {
  const [staff] = await tx
    .select({ id: usersTable.id })
    .from(usersTable)
    .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
    .where(
      and(eq(usersTable.id, userId), inArray(rolesTable.name, staffRoles))
    );
  return staff?.id;
}

export async function updateRequest(
  tx: DbClient,
  request: RequestRow,
  actorId: number,
  values: Partial<typeof requestsTable.$inferInsert>
) {
  await tx
    .update(requestsTable)
    .set({ ...values, updatedAt: new Date(), revision: request.revision + 1 })
    .where(eq(requestsTable.id, request.id));
  if (values.status !== undefined && values.status !== request.status) {
    await tx.insert(requestStatusHistoryTable).values({
      requestId: request.id,
      status: values.status,
      changedBy: actorId,
    });
  }
}
