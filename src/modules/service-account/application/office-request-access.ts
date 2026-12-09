import { OfficeError } from '@/shared/domain/office-operation';
import { officeAudit } from '@/shared/infra/db/office-operation';
import { and, eq, isNull, ne, sql } from 'drizzle-orm';
import type { DbClient } from '@/shared/infra/db/db';
import {
  equipmentTable,
  reviewInvitesTable,
  requestsTable,
  rolesTable,
  usersTable,
} from '@/shared/infra/db/schema';
import {
  cancelVisitReminders,
  queueVisitChange,
  replaceServiceReminders,
} from '../infra/reminder-queue';
import { type OfficeCommand } from '../domain/office-command';
import type { OfficeCommandResult } from '@/shared/domain/office-operation';
import {
  event,
  updateRequest,
  getOpenVisit,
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
      await checkAccountForRequest(tx, request, command.userId);
      const linked = await updateRequest(tx, request, actorId, {
        userId: command.userId,
      });
      const [equipment] = await tx
        .update(equipmentTable)
        .set({
          userId: command.userId,
          revision: sql`${equipmentTable.revision} + 1`,
        })
        .where(eq(equipmentTable.purchaseRequestId, requestId))
        .returning();
      if (equipment) await replaceServiceReminders(tx, equipment, now);
      const visit = await getOpenVisit(tx, requestId);
      if (visit)
        await queueVisitChange(tx, linked, visit, 'visit_scheduled', now);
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
      if (newUserId === request.userId) return result;
      if (newUserId !== null)
        await checkAccountForRequest(tx, request, newUserId);

      const [purchaseEquipment] = await tx
        .select({ id: equipmentTable.id })
        .from(equipmentTable)
        .where(eq(equipmentTable.purchaseRequestId, requestId))
        .for('update');
      const related = purchaseEquipment
        ? await tx
            .select()
            .from(requestsTable)
            .where(
              and(
                eq(requestsTable.equipmentId, purchaseEquipment.id),
                ne(requestsTable.id, requestId),
                eq(requestsTable.userId, request.userId)
              )
            )
            .orderBy(requestsTable.id)
            .for('update')
        : [];
      if (
        command.operation === 'relinkAccount' &&
        (command.expectedEquipmentId !== purchaseEquipment?.id ||
          command.expectedRelatedIds !== related.map(({ id }) => id).join(','))
      ) {
        throw new OfficeError(
          'Связанные записи изменились. Загрузите заявку и проверьте список.',
          true
        );
      }
      await changeRequestAccess(
        tx,
        request,
        actorId,
        command.reason,
        now,
        newUserId
      );
      if (purchaseEquipment) {
        const [equipment] = await tx
          .update(equipmentTable)
          .set({
            userId: newUserId,
            revision: sql`${equipmentTable.revision} + 1`,
          })
          .where(eq(equipmentTable.id, purchaseEquipment.id))
          .returning();
        await replaceServiceReminders(tx, equipment, now);
      }
      for (const other of related) {
        await changeRequestAccess(
          tx,
          other,
          actorId,
          command.reason,
          now,
          null
        );
      }
      return result;
    }
  }
}

async function checkAccountForRequest(
  tx: DbClient,
  request: RequestRow,
  userId: number
) {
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
  if (!request.equipmentId) return;
  const [equipment] = await tx
    .select({
      purchaseRequestId: equipmentTable.purchaseRequestId,
      userId: equipmentTable.userId,
    })
    .from(equipmentTable)
    .where(eq(equipmentTable.id, request.equipmentId));
  if (
    equipment &&
    equipment.purchaseRequestId !== request.id &&
    equipment.userId !== userId
  ) {
    throw new OfficeError(
      equipment.purchaseRequestId
        ? 'Сначала привяжите к этому аккаунту заявку на покупку №' +
            equipment.purchaseRequestId +
            '.'
        : 'Выбранный аккаунт не связан с установкой.'
    );
  }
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
  const updated = await updateRequest(tx, request, actorId, {
    userId: newUserId,
  });
  const visit = await getOpenVisit(tx, request.id);
  await cancelVisitReminders(tx, request.id, now, 'Изменена привязка аккаунта');
  if (visit) await queueVisitChange(tx, updated, visit, 'visit_scheduled', now);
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
