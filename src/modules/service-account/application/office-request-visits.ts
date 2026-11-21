import { OfficeError } from '@/shared/domain/office-operation';
import { officeAudit } from '@/shared/infra/db/office-operation';
import { and, eq, gt, inArray, lt, ne, sql } from 'drizzle-orm';
import {
  crewsTable,
  manualContactsTable,
  visitsTable,
} from '@/shared/infra/db/schema';
import { queueVisitChange } from '../infra/reminder-queue';
import { type OfficeCommand } from '../domain/office-command';
import type { OfficeCommandResult } from '@/shared/domain/office-operation';
import {
  event,
  updateRequest,
  getOpenVisit,
  openVisit,
  changeVisitStatus,
  moscowTime,
  type RequestCommandContext,
} from './office-request-state';

async function moveVisitNoticeVersion(
  tx: RequestCommandContext['tx'],
  visitId: number,
  previous: number,
  version: number
) {
  await tx.execute(
    sql`update reminders set visit_version = ${version}, lease_until = case when channel = 'email' then lease_until else null end where visit_id = ${visitId} and visit_version = ${previous} and (cancelled_at is null or cancel_reason = 'Канал недоступен')`
  );
  await tx
    .update(manualContactsTable)
    .set({ visitVersion: version })
    .where(
      and(
        eq(manualContactsTable.visitId, visitId),
        eq(manualContactsTable.visitVersion, previous)
      )
    );
}

export async function processRequestVisitCommand(
  context: RequestCommandContext,
  command: OfficeCommand<'scheduleVisit' | 'editVisitDetails' | 'visitStatus'>
): Promise<OfficeCommandResult> {
  const { tx, actorId, now, request } = context;
  const requestId = request.id;
  const result = { id: requestId };
  const visit = await getOpenVisit(tx, requestId);
  switch (command.operation) {
    case 'scheduleVisit': {
      if (
        visit
          ? visit.id !== command.visitId || visit.version !== command.version
          : command.visitId !== undefined
      ) {
        throw new OfficeError(
          'Выезд уже изменён. Загрузите актуальные данные и проверьте заполненные поля.',
          true
        );
      }
      if (visit && !command.reason)
        throw new OfficeError('Укажите причину переноса.', false, 'reason');
      const startsAt = moscowTime(command.startsAt);
      const endsAt = moscowTime(command.endsAt);
      if (
        visit?.crewId === command.crewId &&
        visit.startsAt.getTime() === startsAt.getTime() &&
        visit.endsAt?.getTime() === endsAt.getTime()
      )
        throw new OfficeError(
          'Дата, время и бригада не изменились. Для правки адреса или контакта выберите «Уточнить адрес и контакт».'
        );
      if (startsAt <= now)
        throw new OfficeError(
          'Укажите время начала в будущем.',
          false,
          'startsAt'
        );
      if (
        endsAt <= startsAt ||
        endsAt.getTime() - startsAt.getTime() >= 30 * 86400_000
      )
        throw new OfficeError(
          'Укажите окончание после начала. Интервал должен быть короче 30 дней.',
          false,
          'endsAt'
        );
      const crewIds = [
        ...new Set([command.crewId, ...(visit?.crewId ? [visit.crewId] : [])]),
      ];
      const crews = await tx
        .select()
        .from(crewsTable)
        .where(inArray(crewsTable.id, crewIds))
        .orderBy(crewsTable.id)
        .for('update');
      if (!crews.some((crew) => crew.id === command.crewId && crew.active))
        throw new OfficeError('Выберите действующую бригаду.', false, 'crewId');
      const [busy] = await tx
        .select({
          id: visitsTable.id,
          startsAt: visitsTable.startsAt,
          endsAt: visitsTable.endsAt,
        })
        .from(visitsTable)
        .where(
          and(
            eq(visitsTable.crewId, command.crewId),
            openVisit,
            lt(visitsTable.startsAt, endsAt),
            gt(visitsTable.endsAt, startsAt),
            visit ? ne(visitsTable.id, visit.id) : undefined
          )
        )
        .limit(1);
      if (busy) {
        const format = new Intl.DateTimeFormat('ru-RU', {
          dateStyle: 'short',
          timeStyle: 'short',
          timeZone: 'Europe/Moscow',
        });
        throw new OfficeError(
          `Бригада занята с ${format.format(busy.startsAt)} по ${format.format(busy.endsAt!)}. Выберите другое время или бригаду.`,
          false,
          'crewId'
        );
      }
      const values = {
        crewId: command.crewId,
        startsAt,
        endsAt,
        address: command.address,
        contact: command.contact,
        status: 'scheduled' as const,
        reason: command.reason || null,
      };
      const [updated] = await (visit
        ? tx
            .update(visitsTable)
            .set({ ...values, version: visit.version + 1, updatedAt: now })
            .where(eq(visitsTable.id, visit.id))
            .returning()
        : tx
            .insert(visitsTable)
            .values({ ...values, requestId })
            .returning());
      await updateRequest(tx, request, actorId, {
        status: 'in_progress',
        assigneeId: request.assigneeId ?? actorId,
        scheduledAt: startsAt,
      });
      await queueVisitChange(
        tx,
        request,
        updated,
        visit ? 'visit_changed' : 'visit_scheduled',
        now
      );
      await event(
        tx,
        actorId,
        requestId,
        'visit',
        visit ? 'Выезд перенесён' : 'Выезд назначен',
        { from: visit ?? null, to: updated, reason: command.reason }
      );
      await officeAudit(tx, actorId, command.operation, updated.id, {
        from: visit ?? null,
        to: updated,
        reason: command.reason,
      });
      return result;
    }
    case 'editVisitDetails': {
      if (
        !visit ||
        visit.id !== command.visitId ||
        visit.version !== command.version
      )
        throw new OfficeError(
          'Выезд уже изменён. Загрузите актуальные данные.',
          true
        );
      if (
        visit.address === command.address &&
        visit.contact === command.contact
      )
        return result;
      const [updated] = await tx
        .update(visitsTable)
        .set({
          address: command.address,
          contact: command.contact,
          version: visit.version + 1,
          updatedAt: now,
        })
        .where(eq(visitsTable.id, visit.id))
        .returning();
      await moveVisitNoticeVersion(
        tx,
        visit.id,
        visit.version,
        updated.version
      );
      await event(
        tx,
        actorId,
        requestId,
        'visit',
        'Уточнены адрес и контакт выезда'
      );
      await officeAudit(tx, actorId, command.operation, visit.id, {
        from: visit,
        to: updated,
      });
      return result;
    }
    case 'visitStatus': {
      if (
        !visit ||
        visit.id !== command.visitId ||
        visit.version !== command.version
      )
        throw new OfficeError(
          'Выезд уже изменён. Загрузите актуальные данные.',
          true
        );
      if (command.status !== 'confirmed' && !command.reason)
        throw new OfficeError('Укажите причину.', false, 'reason');
      if (command.status === 'confirmed' && visit.status === 'confirmed')
        return result;
      if (
        command.status === 'confirmed' &&
        (!visit.crewId || !visit.endsAt || !visit.address || !visit.contact)
      )
        throw new OfficeError(
          'Сначала уточните интервал, бригаду, адрес и контакт.'
        );
      if (command.status === 'missed' && visit.startsAt > now)
        throw new OfficeError('Выезд ещё не начался.');
      if (command.status === 'confirmed' && visit.endsAt && visit.endsAt <= now)
        throw new OfficeError('Время выезда уже прошло.');
      const updated = await changeVisitStatus(
        tx,
        visit,
        command.status,
        command.reason || visit.reason
      );
      if (updated.status === 'confirmed') {
        await moveVisitNoticeVersion(
          tx,
          visit.id,
          visit.version,
          updated.version
        );
      } else {
        await updateRequest(tx, request, actorId, {
          status: 'in_progress',
          scheduledAt: null,
        });
        await queueVisitChange(tx, request, updated, 'visit_cancelled', now);
      }
      await event(
        tx,
        actorId,
        requestId,
        'visit',
        command.status === 'confirmed'
          ? 'Выезд подтверждён'
          : command.status === 'missed'
            ? 'Выезд не состоялся'
            : 'Выезд отменён',
        { reason: command.reason }
      );
      await officeAudit(tx, actorId, command.operation, visit.id, {
        from: visit,
        to: updated,
        reason: command.reason,
      });
      return result;
    }
  }
}
