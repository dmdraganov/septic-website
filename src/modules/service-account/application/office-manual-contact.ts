import { and, eq, inArray, isNull } from 'drizzle-orm';
import { OfficeError, staffRoles } from '@/shared/domain/office-operation';
import { type DbClient } from '@/shared/infra/db/db';
import {
  manualContactsTable,
  rolesTable,
  usersTable,
} from '@/shared/infra/db/schema';
import { moscowTime } from './office-request-state';

type ManualContactResult = {
  manualAction: 'resolve' | 'retry';
  manualRetryAt?: string;
  manualAssigneeId?: number;
  summary: string;
};

export async function updateManualContact(
  tx: DbClient,
  id: number,
  scope: { requestId: number } | { equipmentId: number },
  input: ManualContactResult,
  now: Date
) {
  const [task] = await tx
    .select({ id: manualContactsTable.id })
    .from(manualContactsTable)
    .where(
      and(
        'requestId' in scope
          ? eq(manualContactsTable.requestId, scope.requestId)
          : eq(manualContactsTable.equipmentId, scope.equipmentId),
        'requestId' in scope
          ? isNull(manualContactsTable.equipmentId)
          : undefined,
        eq(manualContactsTable.id, id),
        isNull(manualContactsTable.resolvedAt)
      )
    )
    .for('update');
  if (!task)
    throw new OfficeError(
      'Задача связи уже закрыта. Загрузите актуальные данные.',
      true
    );

  if (input.manualAction === 'resolve') {
    await tx
      .update(manualContactsTable)
      .set({
        resolvedAt: now,
        resolution: input.summary,
        retryAt: null,
        retryAssigneeId: null,
      })
      .where(eq(manualContactsTable.id, task.id));
    return {};
  }

  // Older callers could record an attempt without scheduling a new one.
  if (!input.manualRetryAt && !input.manualAssigneeId) return {};
  const retryAt = input.manualRetryAt
    ? moscowTime(input.manualRetryAt)
    : undefined;
  if (!retryAt || retryAt <= now)
    throw new OfficeError(
      'Укажите дату и время повторного контакта в будущем.',
      false,
      'manualRetryAt'
    );
  const [assignee] = input.manualAssigneeId
    ? await tx
        .select({ id: usersTable.id })
        .from(usersTable)
        .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
        .where(
          and(
            eq(usersTable.id, input.manualAssigneeId),
            inArray(rolesTable.name, staffRoles)
          )
        )
        .for('share', { of: usersTable })
    : [];
  if (!assignee)
    throw new OfficeError(
      'Выберите действующего сотрудника.',
      false,
      'manualAssigneeId'
    );
  await tx
    .update(manualContactsTable)
    .set({ retryAt, retryAssigneeId: assignee.id })
    .where(eq(manualContactsTable.id, task.id));
  return {
    manualRetryAt: retryAt.toISOString(),
    manualAssigneeId: assignee.id,
  };
}
