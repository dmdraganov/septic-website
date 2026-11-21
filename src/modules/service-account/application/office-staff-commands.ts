import { CLOSED_REQUEST_STATUSES } from '@/modules/requests/domain/request-status';
import { event } from './office-request-state';
import { OfficeError } from '@/shared/domain/office-operation';
import { officeAudit } from '@/shared/infra/db/office-operation';
import { and, eq, notInArray, sql } from 'drizzle-orm';
import { AuthError } from '@/modules/auth/domain/auth-error';
import { type DbClient } from '@/shared/infra/db/db';
import {
  crewsTable,
  requestsTable,
  rolesTable,
  usersTable,
} from '@/shared/infra/db/schema';
import { type OfficeCommand } from '../domain/office-command';
import type { OfficeCommandResult } from '@/shared/domain/office-operation';

export async function processStaffCommand(
  tx: DbClient,
  actorId: number,
  command: OfficeCommand<'crew' | 'role'>,
  now: Date
): Promise<OfficeCommandResult> {
  switch (command.operation) {
    case 'crew': {
      const [old] = command.crewId
        ? await tx
            .select()
            .from(crewsTable)
            .where(eq(crewsTable.id, command.crewId))
            .for('update')
        : [];
      if (command.crewId && !old) throw new OfficeError('Бригада не найдена.');
      const values = { name: command.name, active: command.active };
      const [crew] = await (old
        ? tx
            .update(crewsTable)
            .set(values)
            .where(eq(crewsTable.id, old.id))
            .returning()
        : tx.insert(crewsTable).values(values).returning());
      await officeAudit(tx, actorId, command.operation, crew.id, {
        from: old ?? null,
        to: crew,
      });
      return { id: crew.id };
    }
    case 'role': {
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
      await tx
        .update(usersTable)
        .set({ roleId: role.id })
        .where(eq(usersTable.id, command.userId));
      if (command.role === 'user') {
        const unassigned = await tx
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
        for (const request of unassigned) {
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
      await officeAudit(tx, actorId, command.operation, command.userId, {
        from: previous.role,
        to: command.role,
      });
      return {
        id: command.userId,
        ownRoleChanged: actorId === command.userId,
      };
    }
  }
}
