import { isClosedRequest } from '@/modules/requests/domain/request-status';
import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import { OfficeError } from '@/shared/domain/office-operation';
import { productsTable } from '@/shared/infra/db/schema';
import { officeAudit } from '@/shared/infra/db/office-operation';
import { and, eq, isNotNull } from 'drizzle-orm';
import { moscowDate } from '../domain/service-account';
import type { OfficeCommand } from '../domain/office-command';
import {
  event,
  findStaffAssignee,
  updateRequest,
  type RequestCommandContext,
} from './office-request-state';

export async function processRequestOutcomeCommand(
  context: RequestCommandContext,
  command: OfficeCommand<'note' | 'correct' | 'reopen' | 'finish' | 'close'>
) {
  const { tx, actorId, now, request, topic } = context;
  const requestId = request.id;
  const result = { id: requestId };

  if (
    'performedOn' in command &&
    command.performedOn &&
    command.performedOn > moscowDate(now)
  )
    throw new OfficeError(
      'Дата выполнения не может быть в будущем.',
      false,
      'performedOn'
    );

  if (
    'productId' in command &&
    command.productId !== undefined &&
    command.productId !== request.productId
  ) {
    const [product] = await tx
      .select({ id: productsTable.id })
      .from(productsTable)
      .where(
        and(
          eq(productsTable.id, command.productId),
          isNotNull(productsTable.publishedAt)
        )
      );
    if (!product)
      throw new OfficeError(
        'Модель недоступна. Выберите опубликованную модель.',
        false,
        'productId'
      );
  }

  switch (command.operation) {
    case 'note':
      await event(tx, actorId, requestId, 'note', command.summary);
      return result;
    case 'correct': {
      if (!isClosedRequest(request.status))
        throw new OfficeError('Исправить итог можно у закрытой заявки.');
      if (command.closeReason && request.status !== 'cancelled')
        throw new OfficeError(
          'Причина нужна для заявки, закрытой без результата.'
        );
      if (
        command.clientClosureNote !== undefined &&
        request.status !== 'cancelled'
      )
        throw new OfficeError(
          'Пояснение доступно для заявки, закрытой без результата.',
          false,
          'clientClosureNote'
        );
      if (
        (command.performedOn || command.productId) &&
        request.status !== 'completed'
      )
        throw new OfficeError(
          'Дату работ и модель можно исправить у выполненной заявки.'
        );
      const values = {
        outcome: command.summary,
        performedOn: command.performedOn ?? request.performedOn,
        closeReason: command.closeReason ?? request.closeReason,
        clientClosureNote:
          command.clientClosureNote === undefined
            ? request.clientClosureNote
            : command.clientClosureNote || null,
        productId: command.productId ?? request.productId,
      };
      await updateRequest(tx, request, actorId, values);
      await event(tx, actorId, requestId, 'correction', command.summary, {
        reason: command.reason,
        previousOutcome: request.outcome,
      });
      await officeAudit(tx, actorId, command.operation, requestId, {
        from: {
          outcome: request.outcome,
          performedOn: request.performedOn,
          closeReason: request.closeReason,
          clientClosureNote: request.clientClosureNote,
          productId: request.productId,
        },
        to: values,
        reason: command.reason,
      });
      return result;
    }
    case 'reopen': {
      if (request.status !== 'cancelled')
        throw new OfficeError(
          'Можно вернуть в работу заявку, закрытую без результата.'
        );
      const assigneeId =
        request.assigneeId === null
          ? null
          : ((await findStaffAssignee(tx, request.assigneeId)) ?? null);
      const values = {
        status: 'in_progress' as const,
        assigneeId,
        closeReason: null,
        clientClosureNote: null,
        closedAt: null,
        outcome: null,
      };
      await updateRequest(tx, request, actorId, values);
      await event(tx, actorId, requestId, 'correction', command.reason);
      await officeAudit(tx, actorId, command.operation, requestId, {
        from: {
          status: request.status,
          assigneeId: request.assigneeId,
          closeReason: request.closeReason,
          clientClosureNote: request.clientClosureNote,
          outcome: request.outcome,
          closedAt: request.closedAt,
        },
        to: values,
        reason: command.reason,
      });
      return result;
    }
    case 'close': {
      const clientClosureNote = command.clientClosureNote || null;
      await updateRequest(tx, request, actorId, {
        status: 'cancelled',
        closeReason: command.closeReason,
        clientClosureNote,
        closedAt: now,
        outcome: command.summary,
        nextContactAt: null,
      });
      await event(tx, actorId, requestId, 'closed', command.summary, {
        reason: command.closeReason,
      });
      await officeAudit(tx, actorId, command.operation, requestId, {
        from: request.status,
        to: 'cancelled',
        reason: command.closeReason,
        summary: command.summary,
        clientClosureNote,
      });
      return result;
    }
    case 'finish': {
      const productId = command.productId ?? request.productId;
      if (topic === REQUEST_TOPICS.purchase && productId === null)
        throw new OfficeError('Выберите модель.', false, 'productId');
      const performedOn = command.performedOn ?? moscowDate(now);
      await updateRequest(tx, request, actorId, {
        status: 'completed',
        closedAt: now,
        performedOn,
        outcome: command.outcome,
        productId,
        nextContactAt: null,
      });
      await event(tx, actorId, requestId, 'finished', command.outcome);
      await officeAudit(tx, actorId, command.operation, requestId, {
        from: request.status,
        to: 'completed',
        productId,
        performedOn,
      });
      return result;
    }
  }
}
