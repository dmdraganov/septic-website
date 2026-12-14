import { OfficeError } from '@/shared/domain/office-operation';
import { officeAudit } from '@/shared/infra/db/office-operation';
import { and, eq, isNull } from 'drizzle-orm';
import type { DbClient } from '@/shared/infra/db/db';
import {
  reviewInvitesTable,
  rolesTable,
  usersTable,
} from '@/shared/infra/db/schema';
import { type OfficeCommand } from '../domain/office-command';
import type { OfficeCommandResult } from '@/shared/domain/office-operation';
import {
  event,
  updateRequest,
  type RequestRow,
  type RequestCommandContext,
} from './office-request-state';

export async function processRequestAccessCommand(
  context: RequestCommandContext,
  command: OfficeCommand<'linkAccount' | 'unlink' | 'relinkAccount'>
): Promise<OfficeCommandResult> {
  const { tx, actorId, now, request } = context;
  const requestId = request.id;
  const result = { id: requestId };
  switch (command.operation) {
    case 'linkAccount': {
      if (request.userId !== null)
        throw new OfficeError('Сначала отвяжите текущий аккаунт.');
      await checkClientAccount(tx, command.userId);
      await updateRequest(tx, request, actorId, {
        userId: command.userId,
      });
      await officeAudit(tx, actorId, command.operation, requestId, {
        from: null,
        to: command.userId,
      });
      return result;
    }
    case 'unlink':
    case 'relinkAccount': {
      if (!request.userId)
        throw new OfficeError('К заявке не привязан аккаунт.');
      const newUserId =
        command.operation === 'relinkAccount' ? command.userId : null;
      if (newUserId === request.userId)
        throw new OfficeError(
          'Выберите другой кабинет для переноса доступа.',
          false,
          'userId'
        );
      if (newUserId !== null) await checkClientAccount(tx, newUserId);
      await changeRequestAccess(
        tx,
        request,
        actorId,
        command.reason,
        now,
        newUserId
      );
      return result;
    }
  }
}

async function checkClientAccount(tx: DbClient, userId: number) {
  const [user] = await tx
    .select({ id: usersTable.id })
    .from(usersTable)
    .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
    .where(and(eq(usersTable.id, userId), eq(rolesTable.name, 'user')))
    .for('share', { of: usersTable });
  if (!user)
    throw new OfficeError(
      'Выберите действующий аккаунт клиента.',
      false,
      'userId'
    );
}

async function changeRequestAccess(
  tx: DbClient,
  request: RequestRow,
  actorId: number,
  reason: string,
  now: Date,
  newUserId: number | null
) {
  await tx
    .update(reviewInvitesTable)
    .set({ revokedAt: now })
    .where(
      and(
        eq(reviewInvitesTable.requestId, request.id),
        isNull(reviewInvitesTable.consumedAt),
        isNull(reviewInvitesTable.revokedAt)
      )
    );
  await updateRequest(tx, request, actorId, {
    userId: newUserId,
  });
  await event(tx, actorId, request.id, 'correction', reason, {
    access: newUserId === null ? 'revoked' : 'reassigned',
  });
  await officeAudit(
    tx,
    actorId,
    newUserId === null ? 'unlink' : 'relinkAccount',
    request.id,
    {
      from: request.userId,
      to: newUserId,
      reason,
    }
  );
}
