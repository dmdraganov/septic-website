import { OfficeError } from '@/shared/domain/office-operation';
import { officeAudit } from '@/shared/infra/db/office-operation';
import { and, eq, isNull, ne, sql } from 'drizzle-orm';
import type { DbClient } from '@/shared/infra/db/db';
import {
  equipmentTable,
  reviewInvitesTable,
  requestsTable,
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
  command: OfficeCommand<'linkAccount' | 'unlink'>
): Promise<OfficeCommandResult> {
  const { tx, actorId, now, request } = context;
  const requestId = request.id;
  const result = { id: requestId };
  switch (command.operation) {
    case 'linkAccount': {
      if (request.userId !== null)
        throw new OfficeError('Сначала отвяжите текущий аккаунт.');
      const [user] = await tx
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.id, command.userId));
      if (!user) throw new OfficeError('Аккаунт не найден.');
      if (request.equipmentId) {
        const [equipment] = await tx
          .select({
            purchaseRequestId: equipmentTable.purchaseRequestId,
            userId: equipmentTable.userId,
          })
          .from(equipmentTable)
          .where(eq(equipmentTable.id, request.equipmentId));
        if (
          equipment &&
          equipment.purchaseRequestId !== requestId &&
          equipment.userId !== user.id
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
      const linked = await updateRequest(tx, request, actorId, {
        userId: user.id,
      });
      const [equipment] = await tx
        .update(equipmentTable)
        .set({ userId: user.id, revision: sql`${equipmentTable.revision} + 1` })
        .where(eq(equipmentTable.purchaseRequestId, requestId))
        .returning();
      if (equipment) await replaceServiceReminders(tx, equipment, now);
      const visit = await getOpenVisit(tx, requestId);
      if (visit)
        await queueVisitChange(tx, linked, visit, 'visit_scheduled', now);
      await officeAudit(tx, actorId, command.operation, requestId, {
        from: null,
        to: user.id,
      });
      return result;
    }
    case 'unlink': {
      if (!request.userId)
        throw new OfficeError('К заявке не привязан аккаунт.');
      await revokeRequestAccess(tx, request, actorId, command.reason, now);
      const [equipment] = await tx
        .update(equipmentTable)
        .set({ userId: null, revision: sql`${equipmentTable.revision} + 1` })
        .where(eq(equipmentTable.purchaseRequestId, requestId))
        .returning();
      if (equipment) await replaceServiceReminders(tx, equipment, now);
      if (equipment) {
        const related = await tx
          .select()
          .from(requestsTable)
          .where(
            and(
              eq(requestsTable.equipmentId, equipment.id),
              ne(requestsTable.id, requestId),
              eq(requestsTable.userId, request.userId)
            )
          )
          .orderBy(requestsTable.id)
          .for('update');
        for (const other of related) {
          await revokeRequestAccess(tx, other, actorId, command.reason, now);
        }
      }
      return result;
    }
  }
}

async function revokeRequestAccess(
  tx: DbClient,
  request: RequestRow,
  actorId: number,
  reason: string,
  now: Date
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
  await updateRequest(tx, request, actorId, { userId: null });
  const visit = await getOpenVisit(tx, request.id);
  await cancelVisitReminders(tx, request.id, now, 'Изменена привязка аккаунта');
  if (visit)
    await queueVisitChange(
      tx,
      { ...request, userId: null },
      visit,
      'visit_scheduled',
      now
    );
  await event(tx, actorId, request.id, 'correction', reason, {
    access: 'revoked',
  });
  await officeAudit(tx, actorId, 'unlink', request.id, {
    from: request.userId,
    to: null,
    reason,
  });
}
