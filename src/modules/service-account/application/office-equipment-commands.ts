import { OfficeError } from '@/shared/domain/office-operation';
import { officeAudit } from '@/shared/infra/db/office-operation';
import { and, eq, isNull, lt, sql } from 'drizzle-orm';
import { normalizePhone } from '@/shared/domain/phone';
import { type DbClient } from '@/shared/infra/db/db';
import {
  equipmentTable,
  manualContactsTable,
  productsTable,
  rolesTable,
  serviceRecordsTable,
  usersTable,
} from '@/shared/infra/db/schema';
import { moscowDate } from '../domain/service-account';
import { replaceServiceReminders } from '../infra/reminder-queue';
import { type OfficeCommand } from '../domain/office-command';
import type { OfficeCommandResult } from '@/shared/domain/office-operation';
import { checkRevision } from './office-request-state';

export async function processEquipmentCommand(
  tx: DbClient,
  actorId: number,
  command: OfficeCommand<
    | 'resolveServiceContact'
    | 'editEquipment'
    | 'linkEquipmentAccount'
    | 'setService'
    | 'clearService'
  >,
  now: Date
): Promise<OfficeCommandResult> {
  const today = moscowDate(now);
  switch (command.operation) {
    case 'resolveServiceContact': {
      const [task] = await tx
        .select({ id: manualContactsTable.id })
        .from(manualContactsTable)
        .where(
          and(
            eq(manualContactsTable.id, command.manualId),
            eq(manualContactsTable.equipmentId, command.equipmentId),
            isNull(manualContactsTable.resolvedAt)
          )
        )
        .for('update');
      if (!task)
        throw new OfficeError(
          'Задача связи уже закрыта. Загрузите актуальные данные.',
          true
        );
      if (command.manualAction === 'resolve')
        await tx
          .update(manualContactsTable)
          .set({ resolvedAt: now, resolution: command.summary })
          .where(eq(manualContactsTable.id, task.id));
      await officeAudit(tx, actorId, command.operation, command.equipmentId, {
        from: null,
        to: command.summary,
        manualAction: command.manualAction,
        task: task.id,
      });
      return { id: command.equipmentId };
    }
    case 'editEquipment': {
      const [before] = command.equipmentId
        ? await tx
            .select()
            .from(equipmentTable)
            .where(eq(equipmentTable.id, command.equipmentId))
            .for('update')
        : [];
      if (command.equipmentId && !before)
        throw new OfficeError('Установка не найдена.');
      if (before) checkRevision(before.revision, command.revision);
      const linkedPurchase = Boolean(before?.purchaseRequestId);
      const contactPhone = command.contactPhone
        ? normalizePhone(command.contactPhone)
        : null;
      if (command.contactPhone && !contactPhone)
        throw new OfficeError(
          'Укажите корректный телефон.',
          false,
          'contactPhone'
        );
      if (!linkedPurchase && !command.customerName)
        throw new OfficeError('Укажите имя клиента.', false, 'customerName');
      if (!linkedPurchase && !contactPhone)
        throw new OfficeError(
          'Укажите телефон клиента.',
          false,
          'contactPhone'
        );
      const productId = linkedPurchase
        ? before!.productId
        : (command.productId ?? null);
      if (!productId && !command.externalModel)
        throw new OfficeError(
          'Выберите модель или укажите её название.',
          false,
          'externalModel'
        );
      if (productId && !linkedPurchase) {
        const [model] = await tx
          .select({ id: productsTable.id })
          .from(productsTable)
          .where(
            and(
              eq(productsTable.id, productId),
              sql`${productsTable.publishedAt} is not null`
            )
          );
        if (!model)
          throw new OfficeError(
            'Выберите доступную модель.',
            false,
            'productId'
          );
      }
      let userId = before?.userId ?? null;
      if (!before && command.userId) {
        const [user] = await tx
          .select({ id: usersTable.id, phone: usersTable.phone })
          .from(usersTable)
          .where(eq(usersTable.id, command.userId));
        if (!user?.phone || normalizePhone(user.phone) !== contactPhone)
          throw new OfficeError(
            'Телефон выбранного аккаунта отличается от контакта установки.',
            false,
            'userId'
          );
        userId = user.id;
      }
      const installedOn = command.installedOn ?? null;
      if (installedOn && installedOn > today)
        throw new OfficeError(
          'Дата монтажа не может быть в будущем.',
          false,
          'installedOn'
        );
      if (before && before.installedOn !== installedOn) {
        const [record] = await tx
          .select({ id: serviceRecordsTable.id })
          .from(serviceRecordsTable)
          .where(
            and(
              eq(serviceRecordsTable.equipmentId, before.id),
              installedOn
                ? lt(serviceRecordsTable.performedOn, installedOn)
                : undefined
            )
          )
          .limit(1);
        if (record)
          throw new OfficeError(
            'Дата монтажа не согласуется с историей работ.'
          );
      }
      const values = {
        userId,
        productId,
        externalModel: productId ? null : command.externalModel,
        customerName: linkedPurchase
          ? before?.customerName
          : command.customerName,
        contactPhone: linkedPurchase ? before?.contactPhone : contactPhone,
        locality: command.locality,
        address: command.address,
        serialNumber: command.serialNumber || null,
        installedOn,
      };
      const [equipment] = await (before
        ? tx
            .update(equipmentTable)
            .set({ ...values, revision: before.revision + 1 })
            .where(eq(equipmentTable.id, before.id))
            .returning()
        : tx.insert(equipmentTable).values(values).returning());
      await officeAudit(tx, actorId, command.operation, equipment.id, {
        from: before ?? null,
        to: equipment,
      });
      return { id: equipment.id };
    }
    case 'linkEquipmentAccount': {
      const [before] = await tx
        .select()
        .from(equipmentTable)
        .where(eq(equipmentTable.id, command.equipmentId))
        .for('update');
      if (!before) throw new OfficeError('Установка не найдена.');
      checkRevision(before.revision, command.revision);
      if (before.purchaseRequestId)
        throw new OfficeError(
          'Для этой установки измените аккаунт в заявке на покупку.'
        );
      const expectedPhone =
        before.contactPhone && normalizePhone(before.contactPhone);
      const [user] = await tx
        .select({
          id: usersTable.id,
          phone: usersTable.phone,
          role: rolesTable.name,
        })
        .from(usersTable)
        .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
        .where(eq(usersTable.id, command.userId))
        .for('share', { of: usersTable });
      if (
        user?.role !== 'user' ||
        !expectedPhone ||
        !user.phone ||
        normalizePhone(user.phone) !== expectedPhone
      )
        throw new OfficeError(
          'Выберите аккаунт клиента с телефоном, который указан в карточке установки.',
          false,
          'userId'
        );
      if (before.userId === user.id) return { id: before.id };
      await tx
        .update(equipmentTable)
        .set({ userId: user.id, revision: before.revision + 1 })
        .where(eq(equipmentTable.id, before.id));
      await replaceServiceReminders(tx, { ...before, userId: user.id }, now);
      await officeAudit(tx, actorId, command.operation, before.id, {
        from: before.userId,
        to: user.id,
      });
      return { id: before.id };
    }
    case 'setService':
    case 'clearService': {
      const nextServiceOn =
        command.operation === 'setService' ? command.nextServiceOn : null;
      if (nextServiceOn && nextServiceOn <= today)
        throw new OfficeError(
          'Укажите будущую дату обслуживания.',
          false,
          'nextServiceOn'
        );
      const [before] = await tx
        .select()
        .from(equipmentTable)
        .where(eq(equipmentTable.id, command.equipmentId))
        .for('update');
      if (!before) throw new OfficeError('Установка не найдена.');
      checkRevision(before.revision, command.revision);
      if (before.nextServiceOn === nextServiceOn) return { id: before.id };
      await tx
        .update(equipmentTable)
        .set({ nextServiceOn, revision: before.revision + 1 })
        .where(eq(equipmentTable.id, before.id));
      await replaceServiceReminders(tx, { ...before, nextServiceOn }, now);
      await officeAudit(tx, actorId, 'setService', before.id, {
        from: before.nextServiceOn,
        to: nextServiceOn,
      });
      return { id: before.id };
    }
  }
}
