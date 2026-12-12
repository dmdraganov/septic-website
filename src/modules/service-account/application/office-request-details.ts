import { isClosedRequest } from '@/modules/requests/domain/request-status';
import { OfficeError } from '@/shared/domain/office-operation';
import { officeAudit } from '@/shared/infra/db/office-operation';
import { moscowTime } from '../domain/office-date';
import { type OfficeCommand } from '../domain/office-command';
import type { OfficeCommandResult } from '@/shared/domain/office-operation';
import {
  event,
  findStaffAssignee,
  updateRequest,
  type RequestCommandContext,
} from './office-request-state';

export async function processRequestDetailsCommand(
  context: RequestCommandContext,
  command: OfficeCommand<'changeObject' | 'estimate' | 'contact' | 'assign'>
): Promise<OfficeCommandResult> {
  const { tx, actorId, now, request } = context;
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
      await event(tx, actorId, requestId, 'contact', command.summary, {
        contactAt: new Date(
          Math.max(contactAt.getTime(), request.createdAt.getTime())
        ).toISOString(),
      });
      if (!open) return result;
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
        nextContactAt: deadline?.toISOString() ?? null,
      };
    }
    case 'assign': {
      if (
        command.takeNew &&
        (request.status !== 'new' || request.assigneeId !== null)
      )
        throw new OfficeError('Заявка уже взята в работу.');
      const assigneeId = await findStaffAssignee(
        tx,
        command.takeNew ? actorId : command.assigneeId
      );
      if (assigneeId === undefined)
        throw new OfficeError(
          'Выберите действующего сотрудника.',
          false,
          'assigneeId'
        );
      const values = {
        assigneeId,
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
  }
}
