import { event } from './office-request-state';
import { OfficeError, staffRoles } from '@/shared/domain/office-operation';
import { officeAudit } from '@/shared/infra/db/office-operation';
import { eq, sql } from 'drizzle-orm';
import { AuthError } from '@/modules/auth/domain/auth-error';
import { type DbClient } from '@/shared/infra/db/db';
import {
  requestsTable,
  rolesTable,
  usersTable,
} from '@/shared/infra/db/schema';
import { type OfficeCommand } from '../domain/office-command';
import type { OfficeCommandResult } from '@/shared/domain/office-operation';
import {
  openStaffAssignments,
  staffAssignmentsSnapshot,
} from '../infra/office/staff-assignments';

export async function processStaffCommand(
  tx: DbClient,
  actorId: number,
  command: OfficeCommand<'role'>,
  now: Date
): Promise<OfficeCommandResult> {
  const [actor] = await tx
    .select({ role: rolesTable.name })
    .from(usersTable)
    .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
    .where(eq(usersTable.id, actorId));
  if (actor?.role !== 'admin') throw new AuthError('forbidden');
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
    const destination =
      typeof command.assignmentDestination === 'number'
        ? command.assignmentDestination
        : null;
    if (destination !== null) {
      const [recipient] = await tx
        .select({ role: rolesTable.name })
        .from(usersTable)
        .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
        .where(eq(usersTable.id, destination))
        .for('share', { of: usersTable });
      if (
        destination === command.userId ||
        !recipient ||
        !staffRoles.some((role) => role === recipient.role)
      )
        throw new OfficeError(
          'Выберите другого сотрудника с доступом к заявкам.',
          true,
          'assignmentDestination'
        );
    }

    const changed = await tx
      .update(requestsTable)
      .set({
        assigneeId: destination,
        revision: sql`${requestsTable.revision} + 1`,
        updatedAt: now,
      })
      .where(openStaffAssignments(command.userId))
      .returning({ id: requestsTable.id });
    affectedAssignments = changed.length;
    if (command.expectedAssignments) {
      if (
        staffAssignmentsSnapshot(changed).signature !==
        command.expectedAssignments
      )
        throw new OfficeError(
          'Список открытых заявок изменился. Загрузите актуальные данные и повторите выбор.',
          true
        );
      if (
        affectedAssignments > 0 &&
        command.assignmentDestination === undefined
      )
        throw new OfficeError(
          'Укажите, кому передать открытые заявки.',
          false,
          'assignmentDestination'
        );
    }
    for (const request of changed) {
      await event(
        tx,
        actorId,
        request.id,
        'assign',
        destination === null
          ? 'Ответственный снят после отзыва роли'
          : 'Заявка передана другому сотруднику после отзыва роли',
        { from: command.userId, to: destination }
      );
      await officeAudit(tx, actorId, 'assign', request.id, {
        from: command.userId,
        to: destination,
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
    ...(command.expectedAssignments && affectedAssignments !== undefined
      ? { affectedAssignments }
      : {}),
  });
  return {
    id: command.userId,
    ownRoleChanged: actorId === command.userId,
    affectedAssignments,
  };
}
