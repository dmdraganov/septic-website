import { event } from './office-request-state';
import { OfficeError } from '@/shared/domain/office-operation';
import { officeAudit } from '@/shared/infra/db/office-operation';
import { eq, sql } from 'drizzle-orm';
import { type DbClient } from '@/shared/infra/db/db';
import {
  requestsTable,
  rolesTable,
  usersTable,
} from '@/shared/infra/db/schema';
import { type OfficeCommand } from '../domain/office-command';
import type { OfficeCommandResult } from '@/shared/domain/office-operation';
import { and, notInArray } from 'drizzle-orm';
import { CLOSED_REQUEST_STATUSES } from '@/modules/requests/domain/request-status';

export async function processStaffCommand(
  tx: DbClient,
  actorId: number,
  command: OfficeCommand<'role'>,
  now: Date
): Promise<OfficeCommandResult> {
  const [previous] = await tx
    .select({ id: usersTable.id, role: rolesTable.name })
    .from(usersTable)
    .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
    .where(eq(usersTable.id, command.userId))
    .for('update', { of: usersTable });
  if (!previous) throw new OfficeError('Аккаунт не найден.');
  if (previous.role !== command.expectedRole)
    throw new OfficeError(
      'Роль уже изменили. Загрузите актуальные данные и проверьте права аккаунта.',
      true
    );
  if (previous.role === command.role) return { id: previous.id };
  if (previous.role === 'admin') {
    const admins = await tx
      .select({ id: usersTable.id })
      .from(usersTable)
      .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
      .where(eq(rolesTable.name, 'admin'))
      .limit(2);
    if (admins.length < 2)
      throw new OfficeError('В системе должен остаться администратор.');
  }
  await tx
    .insert(rolesTable)
    .values({ name: command.role })
    .onConflictDoNothing();
  const [role] = await tx
    .select({ id: rolesTable.id })
    .from(rolesTable)
    .where(eq(rolesTable.name, command.role));
  let affectedAssignments: number | undefined;
  if (command.role === 'user') {
    const changed = await tx
      .update(requestsTable)
      .set({
        assigneeId: null,
        revision: sql`${requestsTable.revision} + 1`,
        updatedAt: now,
      })
      .where(
        and(
          eq(requestsTable.assigneeId, command.userId),
          notInArray(requestsTable.status, [...CLOSED_REQUEST_STATUSES])
        )
      )
      .returning({ id: requestsTable.id });
    affectedAssignments = changed.length;
    for (const request of changed) {
      await event(
        tx,
        actorId,
        request.id,
        'assign',
        'Ответственный снят после отзыва роли',
        { from: command.userId, to: null }
      );
      await officeAudit(tx, actorId, 'assign', request.id, {
        from: command.userId,
        to: null,
        reason: 'Отзыв роли',
      });
    }
  }
  await tx
    .update(usersTable)
    .set({ roleId: role.id })
    .where(eq(usersTable.id, command.userId));
  await officeAudit(tx, actorId, command.operation, command.userId, {
    from: previous.role,
    to: command.role,
    affectedAssignments,
  });
  return {
    id: command.userId,
    ownRoleChanged: actorId === command.userId,
    affectedAssignments,
  };
}
