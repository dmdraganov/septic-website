import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import {
  and,
  eq,
  gt,
  inArray,
  isNull,
  lt,
  ne,
  notInArray,
  sql,
} from 'drizzle-orm';
import z from 'zod';
import { AuthError } from '@/modules/auth/domain/auth-error';
import { requireRole } from '@/modules/auth/application/require-role';
import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import { ConsentDocumentRepository } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
import { normalizePhone } from '@/shared/domain/phone';
import { db, type DbClient } from '@/shared/infra/db/db';
import {
  crewsTable,
  equipmentTable,
  manualContactsTable,
  productsTable,
  officeCommandsTable,
  requestClaimsTable,
  requestEventsTable,
  requestLinksTable,
  reviewInvitesTable,
  requestsTable,
  requestStatusHistoryTable,
  requestTopicsTable,
  rolesTable,
  serviceAuditTable,
  serviceRecordsTable,
  usersTable,
  visitsTable,
} from '@/shared/infra/db/schema';
import { moscowDate } from '../domain/service-account';
import { isoDay } from '../domain/office-date';
import {
  cancelVisitReminders,
  queueVisitChange,
  replaceServiceReminders,
} from '../infra/reminder-queue';

export const staffRoles = ['manager', 'admin'] as const;
export const closeReasons = {
  declined: 'Отказ клиента',
  duplicate: 'Дубль',
  unreachable: 'Нет связи',
  other: 'Другая причина',
} as const;
export class OfficeError extends Error {
  constructor(
    message: string,
    readonly reload = false
  ) {
    super(message);
  }
}

const id = z.coerce.number().int().positive().max(2147483647);
const optionalId = z.preprocess((value) => value || undefined, id.optional());
const line = (max: number) =>
  z.string().trim().min(1, 'Заполните поле').max(max);
const date = z.iso.date();
const time = z
  .string()
  .refine(
    (value) =>
      /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value) &&
      Boolean(isoDay(value.slice(0, 10))) &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(value.slice(11)),
    'Укажите дату и время'
  );
const optionalTime = z.preprocess(
  (value) => value || undefined,
  time.optional()
);
const amount = z
  .string()
  .trim()
  .regex(/^\d{1,10}([.,]\d{1,2})?$|^$/, 'Укажите сумму в рублях');
const revision = z.coerce.number().int().nonnegative().max(2147483647);
const key = z.uuid().optional();
const base = { requestId: id, revision: revision.optional() };
const versioned = { ...base, visitId: id, version: id };
const commandSchema = z.discriminatedUnion('operation', [
  z.object({
    operation: z.literal('manualRequest'),
    key: z.uuid(),
    name: line(100),
    phone: line(30),
    topicId: id,
    locality: line(50),
    address: z.string().trim().max(255),
    text: z.string().trim().max(255),
    source: z.enum(['phone', 'messenger']),
    evidence: line(500),
    consentVersionId: id,
    consentAt: time,
    sourceContact: z.string().trim().max(150).optional(),
  }),
  z.object({
    operation: z.literal('assign'),
    ...base,
    assigneeId: id,
    takeNew: z.boolean().optional(),
    nextContactAt: optionalTime,
  }),
  z.object({
    operation: z.literal('contact'),
    ...base,
    summary: line(2000),
    nextContactAt: optionalTime,
    manualId: optionalId,
    contactAt: optionalTime,
    key,
  }),
  z.object({ operation: z.literal('note'), ...base, summary: line(2000), key }),
  z.object({ operation: z.literal('duplicate'), ...base, relatedId: id }),
  z.object({
    operation: z.literal('unlinkDuplicate'),
    ...base,
    relatedId: id,
    reason: line(500),
  }),
  z.object({
    operation: z.literal('changeObject'),
    ...base,
    locality: line(50),
    address: z.string().trim().max(255),
  }),
  z.object({ operation: z.literal('reopen'), ...base, reason: line(500) }),
  z.object({ operation: z.literal('linkEquipment'), ...base, equipmentId: id }),
  z.object({
    operation: z.literal('estimate'),
    ...base,
    equipment: amount,
    installation: amount,
    extras: amount,
  }),
  z.object({
    operation: z.literal('scheduleVisit'),
    ...base,
    key: z.uuid(),
    visitId: optionalId,
    version: optionalId,
    crewId: id,
    startsAt: time,
    endsAt: time,
    address: line(255),
    contact: line(150),
    reason: z.string().trim().max(500).default(''),
  }),
  z.object({
    operation: z.literal('visitStatus'),
    ...versioned,
    status: z.enum(['confirmed', 'cancelled', 'missed']),
    reason: z.string().trim().max(500).default(''),
  }),
  z.object({
    operation: z.literal('finish'),
    ...base,
    visitId: optionalId,
    version: optionalId,
    key: z.uuid(),
    outcome: line(2000),
    performedOn: date,
    productId: optionalId,
    equipmentId: optionalId,
    address: z.string().trim().max(255).optional(),
    serialNumber: z.string().trim().max(100).optional(),
    nextServiceOn: z.preprocess((value) => value || undefined, date.optional()),
    completedVisit: z.preprocess(
      (value) => value === 'on' || value === true,
      z.boolean()
    ),
  }),
  z.object({
    operation: z.literal('close'),
    ...base,
    visitId: optionalId,
    version: optionalId,
    closeReason: z.enum(['declined', 'duplicate', 'unreachable', 'other']),
    summary: line(2000),
  }),
  z.object({
    operation: z.literal('correct'),
    ...base,
    summary: line(2000),
    reason: line(500),
    closeReason: z.preprocess(
      (v) => v || undefined,
      z.enum(['declined', 'duplicate', 'unreachable', 'other']).optional()
    ),
    performedOn: z.preprocess((v) => v || undefined, date.optional()),
    equipmentId: optionalId,
  }),
  z.object({
    operation: z.literal('editEquipment'),
    equipmentId: optionalId,
    revision: revision.optional(),
    userId: optionalId,
    productId: optionalId,
    externalModel: z.string().trim().max(100),
    customerName: z.string().trim().max(100),
    contactPhone: z.string().trim().max(30),
    locality: line(50),
    address: line(255),
    serialNumber: z.string().trim().max(100),
    installedOn: z.preprocess((value) => value || undefined, date.optional()),
    key,
  }),
  z.object({
    operation: z.literal('resolveServiceContact'),
    equipmentId: id,
    manualId: id,
    summary: line(2000),
    key,
  }),
  z.object({
    operation: z.literal('setService'),
    equipmentId: id,
    revision: revision.optional(),
    nextServiceOn: z.preprocess((value) => value || undefined, date.optional()),
  }),
  z.object({
    operation: z.literal('crew'),
    name: line(100),
    crewId: optionalId,
    active: z.preprocess(
      (value) => value === 'on' || value === true,
      z.boolean()
    ),
  }),
  z.object({
    operation: z.literal('role'),
    userId: id,
    role: z.enum(['user', 'manager', 'admin']),
  }),
  z.object({ operation: z.literal('issueClaim'), ...base, userId: id, key }),
  z.object({ operation: z.literal('unlink'), ...base, reason: line(500) }),
]);
type Command = z.infer<typeof commandSchema>;
type RequestRow = typeof requestsTable.$inferSelect;
type Visit = typeof visitsTable.$inferSelect;
type Result = {
  id: number;
  equipmentId?: number;
  code?: string;
  path?: string;
  replayed?: boolean;
};
const openVisit = inArray(visitsTable.status, ['scheduled', 'confirmed']);
const moscowTime = (value: string) => new Date(value + '+03:00');
const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');

export function officeAudit(
  tx: DbClient,
  actorId: number,
  operation: string,
  id: number | string,
  change: object
) {
  return tx
    .insert(serviceAuditTable)
    .values({ actorId, operation, targetId: String(id), change });
}

function checkRevision(actual: number, expected?: number) {
  if (expected !== undefined && actual !== expected)
    throw new OfficeError(
      'Запись изменена. Загрузите актуальные данные и проверьте заполненные поля.',
      true
    );
}

function event(
  tx: DbClient,
  actorId: number,
  requestId: number,
  kind: string,
  text: string,
  details?: Record<string, unknown>
) {
  return tx
    .insert(requestEventsTable)
    .values({ actorId, requestId, kind, text, details });
}

async function updateRequest(
  tx: DbClient,
  request: RequestRow,
  actorId: number,
  values: Partial<typeof requestsTable.$inferInsert>
) {
  const [updated] = await tx
    .update(requestsTable)
    .set({ ...values, updatedAt: new Date(), revision: request.revision + 1 })
    .where(eq(requestsTable.id, request.id))
    .returning();
  if (updated.status !== request.status) {
    await tx.insert(requestStatusHistoryTable).values({
      requestId: request.id,
      status: updated.status,
      changedBy: actorId,
      scheduledAt: updated.scheduledAt,
    });
  }
  return updated;
}

async function getOpenVisit(tx: DbClient, requestId: number) {
  const [visit] = await tx
    .select()
    .from(visitsTable)
    .where(and(eq(visitsTable.requestId, requestId), openVisit))
    .for('update');
  return visit;
}

async function changeVisitStatus(
  tx: DbClient,
  visit: Visit,
  status: Visit['status'],
  reason: string | null
) {
  const [updated] = await tx
    .update(visitsTable)
    .set({ status, reason, version: visit.version + 1, updatedAt: new Date() })
    .where(eq(visitsTable.id, visit.id))
    .returning();
  return updated;
}

async function equipmentForRequest(
  tx: DbClient,
  request: RequestRow,
  id: number
) {
  const [equipment] = await tx
    .select({
      equipment: equipmentTable,
      phone: sql<
        string | null
      >`coalesce(${requestsTable.phone}, ${equipmentTable.contactPhone})`,
    })
    .from(equipmentTable)
    .leftJoin(
      requestsTable,
      eq(requestsTable.id, equipmentTable.purchaseRequestId)
    )
    .where(eq(equipmentTable.id, id))
    .for('update', { of: equipmentTable });
  if (
    !equipment ||
    (request.userId
      ? equipment.equipment.userId !== request.userId
      : !normalizePhone(request.phone) ||
        normalizePhone(equipment.phone ?? '') !== normalizePhone(request.phone))
  ) {
    throw new OfficeError('Установка этого клиента не найдена.');
  }
  return equipment.equipment;
}

async function processCommand(
  tx: DbClient,
  actorId: number,
  command: Command,
  now: Date
): Promise<Result> {
  const today = moscowDate(now);
  if (command.operation === 'manualRequest') {
    const phone = normalizePhone(command.phone);
    if (!phone) throw new OfficeError('Укажите корректный телефон.');
    const consentAt = moscowTime(command.consentAt);
    if (consentAt > now)
      throw new OfficeError(
        'Время получения согласия не может быть в будущем.'
      );
    if (command.source === 'messenger' && !command.sourceContact)
      throw new OfficeError('Укажите исходный контакт в мессенджере.');
    const consent = await new ConsentDocumentRepository(
      tx
    ).assertCurrentRevision(command.consentVersionId);
    if (
      !consent.publishedAt ||
      consent.publishedAt.getTime() >= consentAt.getTime() + 60_000
    )
      throw new OfficeError(
        'Эта редакция ещё не действовала в момент подтверждения. Получите согласие заново.'
      );
    const [request] = await tx
      .insert(requestsTable)
      .values({
        name: command.name,
        phone,
        topicId: command.topicId,
        locality: command.locality,
        address: command.address || null,
        text: command.text || null,
        source: command.source,
        consentDocumentId: consent.id,
      })
      .returning();
    await tx
      .insert(requestStatusHistoryTable)
      .values({ requestId: request.id, status: 'new', changedBy: actorId });
    await event(tx, actorId, request.id, 'consent', command.evidence, {
      channel: command.source,
      version: consent.id,
      consentAt: new Date(
        Math.max(consentAt.getTime(), consent.publishedAt.getTime())
      ).toISOString(),
      sourceContact: command.sourceContact || phone,
      recordedAt: now.toISOString(),
    });
    await officeAudit(tx, actorId, command.operation, request.id, {
      to: { source: command.source, consentDocumentId: consent.id },
    });
    return { id: request.id };
  }
  if (command.operation === 'crew') {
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
  if (command.operation === 'role') {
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
      .where(eq(usersTable.id, command.userId));
    if (!previous) throw new OfficeError('Аккаунт не найден.');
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
            notInArray(requestsTable.status, ['completed', 'cancelled'])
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
    return { id: command.userId };
  }
  if (command.operation === 'resolveServiceContact') {
    const [task] = await tx
      .update(manualContactsTable)
      .set({ resolvedAt: now, resolution: command.summary })
      .where(
        and(
          eq(manualContactsTable.id, command.manualId),
          eq(manualContactsTable.equipmentId, command.equipmentId),
          isNull(manualContactsTable.resolvedAt)
        )
      )
      .returning();
    if (!task) throw new OfficeError('Задача связи уже закрыта.');
    await officeAudit(tx, actorId, command.operation, command.equipmentId, {
      from: null,
      to: command.summary,
      task: task.id,
    });
    return { id: command.equipmentId };
  }
  if (command.operation === 'editEquipment') {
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
      throw new OfficeError('Укажите корректный телефон.');
    if (!linkedPurchase && (!command.customerName || !contactPhone))
      throw new OfficeError('Укажите имя и телефон клиента.');
    const productId = linkedPurchase
      ? before!.productId
      : (command.productId ?? null);
    if (!productId && !command.externalModel)
      throw new OfficeError('Выберите модель или укажите её название.');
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
      if (!model) throw new OfficeError('Модель не найдена.');
    }
    let userId = before?.userId ?? null;
    if (!before && command.userId) {
      const [user] = await tx
        .select({ id: usersTable.id, phone: usersTable.phone })
        .from(usersTable)
        .where(eq(usersTable.id, command.userId));
      if (!user?.phone || normalizePhone(user.phone) !== contactPhone)
        throw new OfficeError(
          'Телефон выбранного аккаунта отличается от контакта установки.'
        );
      userId = user.id;
    }
    const installedOn = command.installedOn ?? null;
    if (installedOn && installedOn > today)
      throw new OfficeError('Дата монтажа не может быть в будущем.');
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
        throw new OfficeError('Дата монтажа не согласуется с историей работ.');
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
  if (command.operation === 'setService') {
    if (command.nextServiceOn && command.nextServiceOn <= today)
      throw new OfficeError('Укажите будущую дату обслуживания.');
    const [before] = await tx
      .select()
      .from(equipmentTable)
      .where(eq(equipmentTable.id, command.equipmentId))
      .for('update');
    if (!before) throw new OfficeError('Установка не найдена.');
    checkRevision(before.revision, command.revision);
    const nextServiceOn = command.nextServiceOn ?? null;
    if (before.nextServiceOn === nextServiceOn) return { id: before.id };
    await tx
      .update(equipmentTable)
      .set({ nextServiceOn, revision: before.revision + 1 })
      .where(eq(equipmentTable.id, before.id));
    await replaceServiceReminders(tx, { ...before, nextServiceOn }, now);
    await officeAudit(tx, actorId, command.operation, before.id, {
      from: before.nextServiceOn,
      to: nextServiceOn,
    });
    return { id: before.id };
  }
  const [row] = await tx
    .select({ request: requestsTable, topic: requestTopicsTable.code })
    .from(requestsTable)
    .innerJoin(
      requestTopicsTable,
      eq(requestsTable.topicId, requestTopicsTable.id)
    )
    .where(eq(requestsTable.id, command.requestId))
    .for('update', { of: requestsTable });
  if (!row) throw new OfficeError('Заявка не найдена.');
  const { request, topic } = row;
  checkRevision(request.revision, command.revision);
  const { id: requestId } = request;
  const open = request.status !== 'completed' && request.status !== 'cancelled';
  const result = { id: requestId };
  if (command.operation === 'issueClaim') {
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
            ? 'Сначала подтвердите для этого аккаунта заявку на покупку №' +
                equipment.purchaseRequestId +
                '.'
            : 'Выбранный аккаунт не связан с установкой.'
        );
      }
    }
    const code = randomInt(10000000, 100000000).toString();
    const claim = {
      userId: user.id,
      actorId,
      hash: hash(`${requestId}:${code}`),
      expiresAt: new Date(now.getTime() + 30 * 60_000),
      attempts: 0,
    };
    await tx
      .insert(requestClaimsTable)
      .values({ requestId, ...claim })
      .onConflictDoUpdate({ target: requestClaimsTable.requestId, set: claim });
    await officeAudit(tx, actorId, command.operation, requestId, {
      to: user.id,
    });
    return { id: requestId, code };
  }
  if (command.operation === 'unlink') {
    if (!request.userId) throw new OfficeError('К заявке не привязан аккаунт.');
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
        throw new OfficeError('Дата выполнения не может быть в будущем.');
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
  if (command.operation === 'changeObject') {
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
  if (command.operation === 'unlinkDuplicate') {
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
  if (command.operation === 'duplicate') {
    if (command.relatedId === requestId)
      throw new OfficeError('Выберите другую заявку.');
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
  if (command.operation === 'estimate') {
    const decimal = (value: string) => (value ? value.replace(',', '.') : null);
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
  if (command.operation === 'contact') {
    const contactAt = command.contactAt ? moscowTime(command.contactAt) : now;
    if (
      contactAt > now ||
      contactAt.getTime() + 60_000 <= request.createdAt.getTime()
    )
      throw new OfficeError(
        'Укажите время контакта между поступлением заявки и текущим временем.'
      );
    if (command.manualId) {
      const [resolved] = await tx
        .update(manualContactsTable)
        .set({ resolvedAt: now, resolution: command.summary })
        .where(
          and(
            eq(manualContactsTable.id, command.manualId),
            eq(manualContactsTable.requestId, requestId),
            isNull(manualContactsTable.resolvedAt)
          )
        )
        .returning();
      if (!resolved) throw new OfficeError('Задача связи уже закрыта.');
    }
    await event(tx, actorId, requestId, 'contact', command.summary, {
      manualId: command.manualId,
      contactAt: new Date(
        Math.max(contactAt.getTime(), request.createdAt.getTime())
      ).toISOString(),
    });
    if (open)
      await updateRequest(tx, request, actorId, {
        nextContactAt: command.nextContactAt
          ? moscowTime(command.nextContactAt)
          : null,
      });
    return result;
  }
  if (!open) {
    if (command.operation === 'finish' && request.status === 'completed')
      throw new OfficeError('Заявка уже завершена.');
    throw new OfficeError('Заявка закрыта.');
  }
  if (command.operation === 'assign') {
    if (command.takeNew && request.status !== 'new')
      throw new OfficeError('Заявка уже взята в работу.');
    const [assignee] = await tx
      .select({ id: usersTable.id })
      .from(usersTable)
      .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
      .where(
        and(
          eq(usersTable.id, command.assigneeId),
          inArray(rolesTable.name, staffRoles)
        )
      );
    if (!assignee) throw new OfficeError('Выберите действующего сотрудника.');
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
  if (command.operation === 'linkEquipment') {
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
  const visit = await getOpenVisit(tx, requestId);
  if (command.operation === 'scheduleVisit') {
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
      throw new OfficeError('Укажите причину переноса.');
    const startsAt = moscowTime(command.startsAt);
    const endsAt = moscowTime(command.endsAt);
    if (
      startsAt <= now ||
      endsAt <= startsAt ||
      endsAt.getTime() - startsAt.getTime() >= 30 * 86400_000
    )
      throw new OfficeError(
        'Укажите будущий интервал короче 30 дней с окончанием после начала.'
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
      throw new OfficeError('Выберите действующую бригаду.');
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
        `Бригада занята: ${format.format(busy.startsAt)} — ${format.format(busy.endsAt!)}.`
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
  if (command.operation === 'visitStatus') {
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
      throw new OfficeError('Укажите причину.');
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
      await tx.execute(
        sql`update reminders set visit_version = ${updated.version}, lease_until = null where visit_id = ${updated.id} and visit_version = ${visit.version} and (cancelled_at is null or cancel_reason = 'Канал недоступен')`
      );
      await tx
        .update(manualContactsTable)
        .set({ visitVersion: updated.version })
        .where(
          and(
            eq(manualContactsTable.visitId, visit.id),
            eq(manualContactsTable.visitVersion, visit.version)
          )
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
  if (
    command.completedVisit &&
    (!visit ||
      visit.startsAt > now ||
      command.performedOn < moscowDate(visit.startsAt) ||
      command.performedOn > moscowDate(visit.endsAt ?? visit.startsAt))
  )
    throw new OfficeError(
      'Укажите выполненный выезд и фактическую дату его проведения.'
    );
  if (command.performedOn > today)
    throw new OfficeError('Дата выполнения не может быть в будущем.');
  if (command.nextServiceOn && command.nextServiceOn <= today)
    throw new OfficeError('Укажите будущую дату обслуживания.');
  let equipmentId = request.equipmentId;
  let productId = request.productId;
  if (topic === REQUEST_TOPICS.purchase) {
    if (!command.productId || !command.address)
      throw new OfficeError('Укажите модель и адрес установки.');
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
        'Модель недоступна. Выберите опубликованную модель.'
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
    if (!command.equipmentId) throw new OfficeError('Выберите установку.');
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
  if (visit) {
    const updated = await changeVisitStatus(
      tx,
      visit,
      command.completedVisit ? 'completed' : 'cancelled',
      command.completedVisit ? null : 'Заявка завершена'
    );
    if (command.completedVisit)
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
  });
  return { id: requestId, equipmentId: equipmentId ?? undefined };
}

async function revokeRequestAccess(
  tx: DbClient,
  request: RequestRow,
  actorId: number,
  reason: string,
  now: Date
) {
  await tx
    .delete(requestClaimsTable)
    .where(eq(requestClaimsTable.requestId, request.id));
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

export async function executeOfficeCommand(
  token: string | null | undefined,
  input: unknown
): Promise<Result> {
  const command = commandSchema.parse(input);
  const admin = [
    'role',
    'crew',
    'unlink',
    'correct',
    'unlinkDuplicate',
    'reopen',
  ].includes(command.operation);
  const allowed = admin ? ['admin'] : staffRoles;
  const actor = await requireRole(token, allowed);
  return db.transaction(async (tx) => {
    if (
      [
        'unlink',
        'issueClaim',
        'finish',
        'linkEquipment',
        'correct',
        'editEquipment',
      ].includes(command.operation)
    ) {
      await tx.execute(sql`select pg_advisory_xact_lock(6840119)`);
    }
    if (
      command.operation === 'duplicate' ||
      command.operation === 'unlinkDuplicate'
    ) {
      await tx.execute(sql`select pg_advisory_xact_lock(6840120)`);
    }
    if (command.operation === 'assign' || command.operation === 'role') {
      await tx.execute(sql`select pg_advisory_xact_lock(6840117)`);
    }
    const [current] = await tx
      .select({ role: rolesTable.name, authVersion: usersTable.authVersion })
      .from(usersTable)
      .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
      .where(eq(usersTable.id, actor.id))
      .for('share', { of: usersTable });
    if (
      !current ||
      current.authVersion !== actor.authVersion ||
      !allowed.some((role) => role === current.role)
    )
      throw new AuthError('forbidden');
    const now = new Date();
    return runOfficeCommandOnce(
      tx,
      actor.id,
      'key' in command ? command.key : undefined,
      command,
      () => processCommand(tx, actor.id, command, now)
    );
  });
}

export async function runOfficeCommandOnce(
  tx: DbClient,
  actorId: number,
  key: string | undefined,
  input: object,
  execute: () => Promise<Result>
): Promise<Result> {
  if (!key) return execute();
  const fingerprint = hash(JSON.stringify(input));
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${key}, 6840118))`
  );
  const [old] = await tx
    .select()
    .from(officeCommandsTable)
    .where(eq(officeCommandsTable.id, key));
  if (old) {
    if (old.actorId !== actorId || old.fingerprint !== fingerprint)
      throw new OfficeError(
        'Этот запрос уже использован. Загрузите актуальную форму.',
        true
      );
    return { ...old.result, replayed: true };
  }
  const result = await execute();
  // Access codes and bearer links are deliberately returned only to their issuer.
  await tx.insert(officeCommandsTable).values({
    id: key,
    actorId,
    fingerprint,
    result: { id: result.id, equipmentId: result.equipmentId },
  });
  return result;
}

export async function redeemOfficeClaim(
  userId: number,
  requestId: number,
  code: string
) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(6840119)`);
    const now = new Date();
    const [request] = await tx
      .select()
      .from(requestsTable)
      .where(eq(requestsTable.id, requestId))
      .for('update');
    if (!request || request.userId !== null) return false;
    const [claim] = await tx
      .select()
      .from(requestClaimsTable)
      .where(eq(requestClaimsTable.requestId, requestId))
      .for('update');
    if (
      !claim ||
      claim.userId !== userId ||
      claim.expiresAt <= now ||
      claim.attempts >= 5
    )
      return false;
    const valid = timingSafeEqual(
      Buffer.from(claim.hash, 'hex'),
      Buffer.from(hash(`${requestId}:${code}`), 'hex')
    );
    if (!valid) {
      await tx
        .update(requestClaimsTable)
        .set({ attempts: claim.attempts + 1 })
        .where(eq(requestClaimsTable.requestId, requestId));
      return false;
    }
    if (request.equipmentId) {
      const [equipment] = await tx
        .select()
        .from(equipmentTable)
        .where(eq(equipmentTable.id, request.equipmentId));
      if (
        equipment &&
        equipment.purchaseRequestId !== requestId &&
        equipment.userId !== userId
      )
        return false;
    }
    await tx
      .delete(requestClaimsTable)
      .where(eq(requestClaimsTable.requestId, requestId));
    await updateRequest(tx, request, claim.actorId, { userId });
    const [equipment] = await tx
      .update(equipmentTable)
      .set({ userId, revision: sql`${equipmentTable.revision} + 1` })
      .where(eq(equipmentTable.purchaseRequestId, requestId))
      .returning();
    if (equipment) await replaceServiceReminders(tx, equipment, now);
    const visit = await getOpenVisit(tx, requestId);
    if (visit)
      await queueVisitChange(
        tx,
        { ...request, userId },
        visit,
        'visit_scheduled',
        now
      );
    await officeAudit(tx, claim.actorId, 'confirmClaim', requestId, {
      from: null,
      to: userId,
    });
    return true;
  });
}
