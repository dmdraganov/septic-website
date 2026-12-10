import { isClosedRequest } from '@/modules/requests/domain/request-status';
import { OfficeError, staffRoles } from '@/shared/domain/office-operation';
import { officeAudit } from '@/shared/infra/db/office-operation';
import { and, eq, inArray } from 'drizzle-orm';
import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import { moscowTime } from '../domain/office-date';
import {
  requestLinksTable,
  rolesTable,
  usersTable,
} from '@/shared/infra/db/schema';
import { type OfficeCommand } from '../domain/office-command';
import { updateManualContact } from './office-manual-contact';
import type { OfficeCommandResult } from '@/shared/domain/office-operation';
import {
  event,
  updateRequest,
  equipmentForRequest,
  type RequestCommandContext,
} from './office-request-state';

export async function processRequestDetailsCommand(
  context: RequestCommandContext,
  command: OfficeCommand<
    | 'changeObject'
    | 'unlinkDuplicate'
    | 'duplicate'
    | 'estimate'
    | 'contact'
    | 'assign'
    | 'linkEquipment'
  >
): Promise<OfficeCommandResult> {
  const { tx, actorId, now, request, topic } = context;
  const requestId = request.id;
  const open = !isClosedRequest(request.status);
  const result = { id: requestId };
  switch (command.operation) {
    case 'changeObject': {
      const values = {
        locality: command.locality,
        address: command.address || null,
      };
      await updateRequest(tx, request, actorId, values);
      await officeAudit(tx, actorId, command.operation, requestId, {
        from: { locality: request.locality, address: request.address },
        to: values,
      });
      return result;
    }
    case 'unlinkDuplicate': {
      const [first, second] = [requestId, command.relatedId].sort(
        (a, b) => a - b
      );
      const [link] = await tx
        .delete(requestLinksTable)
        .where(
          and(
            eq(requestLinksTable.requestId, first),
            eq(requestLinksTable.relatedId, second)
          )
        )
        .returning();
      if (!link) return result;
      for (const [current, other] of [
        [first, second],
        [second, first],
      ]) {
        await event(tx, actorId, current, 'correction', command.reason, {
          unlinkedRequestId: other,
        });
        await officeAudit(tx, actorId, command.operation, current, {
          from: other,
          to: null,
          reason: command.reason,
        });
      }
      return result;
    }
    case 'duplicate': {
      if (command.relatedId === requestId)
        throw new OfficeError('Выберите другую заявку.', false, 'relatedId');
      const [first, second] = [requestId, command.relatedId].sort(
        (a, b) => a - b
      );
      const inserted = await tx
        .insert(requestLinksTable)
        .values({ requestId: first, relatedId: second })
        .onConflictDoNothing()
        .returning();
      if (inserted.length) {
        await event(
          tx,
          actorId,
          requestId,
          'duplicate',
          `Связана с заявкой №${command.relatedId}`
        );
        await event(
          tx,
          actorId,
          command.relatedId,
          'duplicate',
          `Связана с заявкой №${requestId}`
        );
        await officeAudit(tx, actorId, command.operation, requestId, {
          to: command.relatedId,
        });
      }
      return result;
    }
    case 'estimate': {
      const decimal = (value: string) =>
        value ? value.replace(',', '.') : null;
      const values = {
        estimateEquipment: decimal(command.equipment),
        estimateInstallation: decimal(command.installation),
        estimateExtras: decimal(command.extras),
      };
      await updateRequest(tx, request, actorId, values);
      await officeAudit(tx, actorId, command.operation, requestId, {
        from: {
          estimateEquipment: request.estimateEquipment,
          estimateInstallation: request.estimateInstallation,
          estimateExtras: request.estimateExtras,
        },
        to: values,
      });
      return result;
    }
    case 'contact': {
      const contactAt = command.contactAt ? moscowTime(command.contactAt) : now;
      const nextContactAt = command.nextContactAt
        ? moscowTime(command.nextContactAt)
        : undefined;
      const { nextContactAction } = command;
      if (
        open &&
        request.nextContactAt &&
        request.nextContactAt <= now &&
        nextContactAction !== 'keep' &&
        nextContactAction !== 'retry' &&
        nextContactAction !== 'clear'
      )
        throw new OfficeError(
          'Выберите, что сделать с просроченным сроком.',
          false,
          'nextContactAction'
        );
      if (
        nextContactAction === 'retry' &&
        (!nextContactAt || nextContactAt <= now)
      ) {
        throw new OfficeError(
          'Выберите время следующего контакта в будущем.',
          false,
          'nextContactAt'
        );
      }
      if (
        contactAt > now ||
        contactAt.getTime() + 60_000 <= request.createdAt.getTime()
      )
        throw new OfficeError(
          'Укажите время контакта между поступлением заявки и текущим временем.',
          false,
          'contactAt'
        );
      let manualResult: Awaited<ReturnType<typeof updateManualContact>> = {};
      if (command.manualId) {
        if (!command.manualAction)
          throw new OfficeError(
            'Выберите, нужна ли ещё одна попытка.',
            false,
            'manualAction'
          );
        manualResult = await updateManualContact(
          tx,
          command.manualId,
          { requestId },
          { ...command, manualAction: command.manualAction },
          now
        );
      }
      await event(tx, actorId, requestId, 'contact', command.summary, {
        manualId: command.manualId,
        manualAction: command.manualAction,
        ...manualResult,
        contactAt: new Date(
          Math.max(contactAt.getTime(), request.createdAt.getTime())
        ).toISOString(),
      });
      const notice = manualResult.manualRetryAt
        ? { manualRetryAt: manualResult.manualRetryAt }
        : {};
      if (!open) return { ...result, ...notice };
      const deadline =
        nextContactAction === 'clear'
          ? null
          : nextContactAt &&
              (nextContactAction === 'retry' || nextContactAction === undefined)
            ? nextContactAt
            : request.nextContactAt;
      if (deadline?.getTime() !== request.nextContactAt?.getTime())
        await updateRequest(tx, request, actorId, { nextContactAt: deadline });
      return {
        ...result,
        ...notice,
        nextContactAt: deadline?.toISOString() ?? null,
      };
    }
    case 'assign': {
      if (
        command.takeNew &&
        (request.status !== 'new' || request.assigneeId !== null)
      )
        throw new OfficeError('Заявка уже взята в работу.');
      const [assignee] = await tx
        .select({ id: usersTable.id })
        .from(usersTable)
        .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
        .where(
          and(
            eq(usersTable.id, command.takeNew ? actorId : command.assigneeId),
            inArray(rolesTable.name, staffRoles)
          )
        );
      if (!assignee)
        throw new OfficeError(
          'Выберите действующего сотрудника.',
          false,
          'assigneeId'
        );
      const values = {
        assigneeId: assignee.id,
        status:
          request.status === 'new' ? ('in_progress' as const) : request.status,
        nextContactAt: command.takeNew
          ? request.nextContactAt
          : command.nextContactAt
            ? moscowTime(command.nextContactAt)
            : null,
      };
      await updateRequest(tx, request, actorId, values);
      await event(
        tx,
        actorId,
        requestId,
        'assign',
        'Обновлены ответственный и срок контакта',
        values
      );
      await officeAudit(tx, actorId, command.operation, requestId, {
        from: {
          assigneeId: request.assigneeId,
          nextContactAt: request.nextContactAt,
          status: request.status,
        },
        to: values,
      });
      return result;
    }
    case 'linkEquipment': {
      if (
        topic !== REQUEST_TOPICS.installation &&
        topic !== REQUEST_TOPICS.maintenance
      ) {
        throw new OfficeError(
          'Установка привязывается к монтажу или обслуживанию.'
        );
      }
      const equipment = await equipmentForRequest(
        tx,
        request,
        command.equipmentId
      );
      if (request.equipmentId === equipment.id) return result;
      await updateRequest(tx, request, actorId, {
        equipmentId: equipment.id,
        productId: equipment.productId,
      });
      await event(
        tx,
        actorId,
        requestId,
        'equipment',
        'Привязана установка №' + equipment.id
      );
      await officeAudit(tx, actorId, command.operation, requestId, {
        from: request.equipmentId,
        to: equipment.id,
      });
      return result;
    }
  }
}
