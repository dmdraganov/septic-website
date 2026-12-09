import { OfficeError } from '@/shared/domain/office-operation';
import { and, eq, inArray } from 'drizzle-orm';
import { normalizePhone } from '@/shared/domain/phone';
import { type DbClient } from '@/shared/infra/db/db';
import {
  equipmentTable,
  requestEventsTable,
  requestsTable,
  requestStatusHistoryTable,
  usersTable,
  visitsTable,
} from '@/shared/infra/db/schema';
import { equipmentPhone } from '../infra/office/equipment.queries';

export type RequestRow = typeof requestsTable.$inferSelect;
export type Visit = typeof visitsTable.$inferSelect;
export interface RequestCommandContext {
  tx: DbClient;
  actorId: number;
  now: Date;
  request: RequestRow;
  topic: string;
}

export const openVisit = inArray(visitsTable.status, [
  'scheduled',
  'confirmed',
]);
export const moscowTime = (value: string) => new Date(value + '+03:00');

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

export async function updateRequest(
  tx: DbClient,
  request: RequestRow,
  actorId: number,
  values: Partial<typeof requestsTable.$inferInsert>
) {
  const [updated] = await tx
    .update(requestsTable)
    .set({ ...values, updatedAt: new Date(), revision: request.revision + 1 })
    .where(eq(requestsTable.id, request.id))
    .returning();
  if (updated.status !== request.status) {
    await tx.insert(requestStatusHistoryTable).values({
      requestId: request.id,
      status: updated.status,
      changedBy: actorId,
      scheduledAt: updated.scheduledAt,
    });
  }
  return updated;
}

export async function getOpenVisit(tx: DbClient, requestId: number) {
  const [visit] = await tx
    .select()
    .from(visitsTable)
    .where(and(eq(visitsTable.requestId, requestId), openVisit))
    .for('update');
  return visit;
}

export async function changeVisitStatus(
  tx: DbClient,
  visit: Visit,
  status: Visit['status'],
  reason: string | null
) {
  const [updated] = await tx
    .update(visitsTable)
    .set({ status, reason, version: visit.version + 1, updatedAt: new Date() })
    .where(eq(visitsTable.id, visit.id))
    .returning();
  return updated;
}

export async function equipmentForRequest(
  tx: DbClient,
  request: Pick<RequestRow, 'userId' | 'phone'>,
  id: number
) {
  const [equipment] = await tx
    .select({
      equipment: equipmentTable,
      phone: equipmentPhone,
    })
    .from(equipmentTable)
    .leftJoin(
      requestsTable,
      eq(requestsTable.id, equipmentTable.purchaseRequestId)
    )
    .leftJoin(usersTable, eq(usersTable.id, equipmentTable.userId))
    .where(eq(equipmentTable.id, id))
    .for('update', { of: equipmentTable });
  if (
    !equipment ||
    (request.userId
      ? equipment.equipment.userId !== request.userId
      : !normalizePhone(request.phone) ||
        normalizePhone(equipment.phone ?? '') !== normalizePhone(request.phone))
  ) {
    throw new OfficeError('Установка этого клиента не найдена.');
  }
  return equipment.equipment;
}
