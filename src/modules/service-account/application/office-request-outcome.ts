import { isClosedRequest } from '@/modules/requests/domain/request-status';
import { OfficeError } from '@/shared/domain/office-operation';
import { officeAudit } from '@/shared/infra/db/office-operation';
import { and, eq, lt, ne, sql } from 'drizzle-orm';
import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import {
  equipmentTable,
  productsTable,
  requestsTable,
  requestTopicsTable,
  serviceRecordsTable,
} from '@/shared/infra/db/schema';
import { moscowDate } from '../domain/service-account';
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
  changeVisitStatus,
  equipmentForRequest,
  type RequestCommandContext,
} from './office-request-state';

export async function processRequestOutcomeCommand(
  context: RequestCommandContext,
  command: OfficeCommand<'note' | 'correct' | 'reopen' | 'finish' | 'close'>
): Promise<OfficeCommandResult> {
  const { tx, actorId, now, request, topic } = context;
  const requestId = request.id;
  const open = !isClosedRequest(request.status);
  const result = { id: requestId };
  const today = moscowDate(now);
  if (command.operation === 'note' || command.operation === 'correct') {
    const kind = command.operation === 'correct' ? 'correction' : 'note';
    await event(
      tx,
      actorId,
      requestId,
      kind,
      command.summary,
      command.operation === 'correct'
        ? { reason: command.reason, previousOutcome: request.outcome }
        : undefined
    );
    if (command.operation === 'correct') {
      if (open)
        throw new OfficeError('Исправить итог можно у закрытой заявки.');
      const [record] = await tx
        .select()
        .from(serviceRecordsTable)
        .where(eq(serviceRecordsTable.requestId, requestId));
      const performedOn = command.performedOn ?? request.performedOn;
      if (performedOn && performedOn > today)
        throw new OfficeError(
          'Дата выполнения не может быть в будущем.',
          false,
          'performedOn'
        );
      if (command.closeReason && request.status !== 'cancelled')
        throw new OfficeError(
          'Причина нужна для заявки, закрытой без результата.'
        );
      if (command.performedOn && request.status !== 'completed')
        throw new OfficeError('Дата работ доступна у завершённой заявки.');
      let equipmentId = request.equipmentId;
      let productId = request.productId;
      if (command.equipmentId && !record)
        throw new OfficeError('У заявки нет записи о работах для переноса.');
      if (record && performedOn) {
        const [previous] = await tx
          .select()
          .from(equipmentTable)
          .where(eq(equipmentTable.id, record.equipmentId))
          .for('update');
        const equipment =
          command.equipmentId && command.equipmentId !== record.equipmentId
            ? await equipmentForRequest(tx, request, command.equipmentId)
            : previous;
        const moving = previous.id !== equipment.id;
        if (topic === REQUEST_TOPICS.installation) {
          if (
            equipment.installedOn &&
            equipment.installedOn !==
              (moving ? performedOn : record.performedOn)
          )
            throw new OfficeError(
              'На установке уже записана другая дата монтажа.'
            );
          const [earlier] = await tx
            .select({ id: serviceRecordsTable.id })
            .from(serviceRecordsTable)
            .where(
              and(
                eq(serviceRecordsTable.equipmentId, equipment.id),
                ne(serviceRecordsTable.id, record.id),
                lt(serviceRecordsTable.performedOn, performedOn)
              )
            )
            .limit(1);
          if (earlier)
            throw new OfficeError(
              'Новая дата монтажа позже уже записанных работ.'
            );
          if (equipment.installedOn !== performedOn) {
            await tx
              .update(equipmentTable)
              .set({
                installedOn: performedOn,
                revision: equipment.revision + 1,
              })
              .where(eq(equipmentTable.id, equipment.id));
          }
          if (moving && previous.installedOn === record.performedOn) {
            const [otherInstallation] = await tx
              .select({ id: serviceRecordsTable.id })
              .from(serviceRecordsTable)
              .innerJoin(
                requestsTable,
                eq(requestsTable.id, serviceRecordsTable.requestId)
              )
              .innerJoin(
                requestTopicsTable,
                eq(requestTopicsTable.id, requestsTable.topicId)
              )
              .where(
                and(
                  eq(serviceRecordsTable.equipmentId, previous.id),
                  ne(serviceRecordsTable.id, record.id),
                  eq(requestTopicsTable.code, REQUEST_TOPICS.installation)
                )
              )
              .limit(1);
            if (!otherInstallation) {
              await tx
                .update(equipmentTable)
                .set({ installedOn: null, revision: previous.revision + 1 })
                .where(eq(equipmentTable.id, previous.id));
            }
          }
        } else if (
          equipment.installedOn &&
          performedOn < equipment.installedOn
        ) {
          throw new OfficeError(
            'Дата работ не может быть раньше даты монтажа.'
          );
        }
        equipmentId = equipment.id;
        productId = equipment.productId;
        await tx
          .update(serviceRecordsTable)
          .set({ equipmentId, summary: command.summary, performedOn })
          .where(eq(serviceRecordsTable.id, record.id));
      }
      const values = {
        outcome: command.summary,
        performedOn,
        equipmentId,
        productId,
        closeReason: command.closeReason ?? request.closeReason,
      };
      await updateRequest(tx, request, actorId, values);
      await officeAudit(tx, actorId, command.operation, requestId, {
        from: {
          outcome: request.outcome,
          performedOn: request.performedOn,
          closeReason: request.closeReason,
          record,
        },
        to: values,
        reason: command.reason,
      });
    }
    return result;
  }
  if (command.operation === 'reopen') {
    if (request.status !== 'cancelled')
      throw new OfficeError(
        'Можно вернуть в работу заявку, закрытую без результата.'
      );
    const values = {
      status: 'in_progress' as const,
      closeReason: null,
      closedAt: null,
      outcome: null,
    };
    await updateRequest(tx, request, actorId, values);
    await event(tx, actorId, requestId, 'correction', command.reason);
    await officeAudit(tx, actorId, command.operation, requestId, {
      from: {
        status: request.status,
        closeReason: request.closeReason,
        outcome: request.outcome,
        closedAt: request.closedAt,
      },
      to: values,
      reason: command.reason,
    });
    return result;
  }
  const visit = await getOpenVisit(tx, requestId);
  if (
    (command.operation === 'finish' || command.operation === 'close') &&
    (visit?.id !== command.visitId || visit?.version !== command.version)
  ) {
    throw new OfficeError(
      'Выезд уже изменён. Загрузите актуальные данные перед закрытием заявки.',
      true
    );
  }
  if (command.operation === 'close') {
    if (visit) {
      const updated = await changeVisitStatus(
        tx,
        visit,
        'cancelled',
        command.summary
      );
      await queueVisitChange(tx, request, updated, 'visit_cancelled', now);
    } else
      await cancelVisitReminders(tx, requestId, now, 'Заявка закрыта', true);
    await updateRequest(tx, request, actorId, {
      status: 'cancelled',
      closeReason: command.closeReason,
      closedAt: now,
      outcome: command.summary,
      scheduledAt: null,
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
    });
    return result;
  }
  if (Boolean(visit) !== Boolean(command.visitOutcome))
    throw new OfficeError(
      'Выберите, как завершить выезд.',
      false,
      'visitOutcome'
    );
  if (
    command.visitOutcome === 'completed' &&
    (!visit ||
      visit.startsAt > now ||
      command.performedOn < moscowDate(visit.startsAt) ||
      command.performedOn > moscowDate(visit.endsAt ?? visit.startsAt))
  )
    throw new OfficeError(
      'Укажите выполненный выезд и фактическую дату его проведения.',
      false,
      'performedOn'
    );
  if (command.performedOn > today)
    throw new OfficeError(
      'Дата выполнения не может быть в будущем.',
      false,
      'performedOn'
    );
  if (command.nextServiceOn && command.nextServiceOn <= today)
    throw new OfficeError(
      'Укажите будущую дату обслуживания.',
      false,
      'nextServiceOn'
    );
  let equipmentId = request.equipmentId;
  let productId = request.productId;
  if (topic === REQUEST_TOPICS.purchase) {
    if (!command.productId)
      throw new OfficeError('Выберите модель.', false, 'productId');
    if (!command.address)
      throw new OfficeError('Укажите адрес установки.', false, 'address');
    const [product] = await tx
      .select({ id: productsTable.id })
      .from(productsTable)
      .where(
        and(
          eq(productsTable.id, command.productId),
          sql`${productsTable.publishedAt} is not null`
        )
      );
    if (!product)
      throw new OfficeError(
        'Модель недоступна. Выберите опубликованную модель.',
        false,
        'productId'
      );
    productId = product.id;
    const [equipment] = await tx
      .insert(equipmentTable)
      .values({
        userId: request.userId,
        productId,
        purchaseRequestId: requestId,
        locality: request.locality,
        address: command.address,
        serialNumber: command.serialNumber || null,
        nextServiceOn: command.nextServiceOn,
      })
      .returning();
    equipmentId = equipment.id;
    if (equipment.nextServiceOn)
      await replaceServiceReminders(tx, equipment, now);
  } else if (
    topic === REQUEST_TOPICS.installation ||
    topic === REQUEST_TOPICS.maintenance
  ) {
    if (!command.equipmentId)
      throw new OfficeError('Выберите установку.', false, 'equipmentId');
    if (equipmentId && equipmentId !== command.equipmentId)
      throw new OfficeError('Заявка уже связана с другой установкой.');
    const equipment = await equipmentForRequest(
      tx,
      request,
      command.equipmentId
    );
    if (equipment.installedOn && command.performedOn < equipment.installedOn)
      throw new OfficeError('Дата работ не может быть раньше даты монтажа.');
    if (
      topic === REQUEST_TOPICS.installation &&
      equipment.installedOn &&
      command.performedOn !== equipment.installedOn
    )
      throw new OfficeError('Дата монтажа уже записана в карточке установки.');
    equipmentId = equipment.id;
    productId = equipment.productId;
    await tx.insert(serviceRecordsTable).values({
      equipmentId,
      requestId,
      performedOn: command.performedOn,
      summary: command.outcome,
    });
    const [updated] = await tx
      .update(equipmentTable)
      .set({
        installedOn:
          topic === REQUEST_TOPICS.installation
            ? command.performedOn
            : equipment.installedOn,
        nextServiceOn: command.nextServiceOn ?? equipment.nextServiceOn,
        revision: equipment.revision + 1,
      })
      .where(eq(equipmentTable.id, equipmentId))
      .returning();
    if (updated.nextServiceOn !== equipment.nextServiceOn)
      await replaceServiceReminders(tx, updated, now);
  }
  if (visit && command.visitOutcome) {
    const completed = command.visitOutcome === 'completed';
    const updated = await changeVisitStatus(
      tx,
      visit,
      command.visitOutcome,
      completed ? null : 'Заявка завершена'
    );
    if (completed)
      await cancelVisitReminders(tx, requestId, now, 'Работы выполнены');
    else await queueVisitChange(tx, request, updated, 'visit_cancelled', now);
  } else
    await cancelVisitReminders(tx, requestId, now, 'Заявка завершена', true);
  await updateRequest(tx, request, actorId, {
    status: 'completed',
    closedAt: now,
    performedOn: command.performedOn,
    outcome: command.outcome,
    equipmentId,
    productId,
    scheduledAt: null,
    nextContactAt: null,
  });
  await event(tx, actorId, requestId, 'finished', command.outcome);
  await officeAudit(tx, actorId, command.operation, requestId, {
    from: request.status,
    to: 'completed',
    equipmentId,
    productId,
    performedOn: command.performedOn,
    visitOutcome: command.visitOutcome,
  });
  return { id: requestId, equipmentId: equipmentId ?? undefined };
}
