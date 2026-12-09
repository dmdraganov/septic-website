import z from 'zod';
import { isoDay } from './office-date';
import { russianPhoneSchema } from '@/shared/domain/phone';

const id = z.coerce.number().int().positive().max(2147483647);
const optionalId = z.preprocess((value) => value || undefined, id.optional());
const line = (max: number) =>
  z.string().trim().min(1, 'Заполните поле').max(max);
const date = z.iso.date({ error: 'Укажите дату.' });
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
export const officeCommandSchema = z.discriminatedUnion('operation', [
  z
    .object({
      operation: z.literal('manualRequest'),
      key: z.uuid(),
      name: line(100),
      phone: russianPhoneSchema,
      topicId: id,
      equipmentId: optionalId,
      locality: line(50),
      address: z.string().trim().max(255),
      text: z.string().trim().max(255),
      source: z.enum(['phone', 'messenger']),
      evidence: line(500),
      consentVersionId: id,
      consentAt: time,
      sourceContact: z.string().trim().max(150).optional(),
    })
    .refine(
      ({ source, sourceContact }) =>
        source !== 'messenger' || Boolean(sourceContact),
      {
        path: ['sourceContact'],
        message: 'Укажите имя или номер в мессенджере.',
      }
    ),
  z.object({
    operation: z.literal('assign'),
    ...base,
    assigneeId: id,
    takeNew: z.union([z.boolean(), z.literal('true')]).optional(),
    nextContactAt: optionalTime,
  }),
  z.object({
    operation: z.literal('contact'),
    ...base,
    summary: line(2000),
    nextContactAt: optionalTime,
    nextContactAction: z.preprocess(
      (value) => value || undefined,
      z.enum(['keep', 'retry', 'clear', 'schedule', 'outcome']).optional()
    ),
    continueTo: z.preprocess(
      (value) => value || undefined,
      z.enum(['schedule', 'outcome']).optional()
    ),
    manualId: optionalId,
    manualAction: z.enum(['retry', 'resolve']).optional(),
    manualRetryAt: optionalTime,
    manualAssigneeId: optionalId,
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
    startsAt: time,
    endsAt: time,
    address: line(255),
    contact: line(150),
    reason: z.string().trim().max(500).default(''),
  }),
  z.object({
    operation: z.literal('editVisitDetails'),
    ...versioned,
    address: line(255),
    contact: line(150),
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
    visitOutcome: z.preprocess(
      (value) => value || undefined,
      z
        .enum(['completed', 'cancelled'], {
          error: 'Выберите, как завершить выезд.',
        })
        .optional()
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
    externalModel: z.string().trim().max(100).default(''),
    customerName: z.string().trim().max(100),
    contactPhone: z
      .string()
      .trim()
      .pipe(z.union([z.literal(''), russianPhoneSchema])),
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
    manualAction: z.enum(['retry', 'resolve']),
    manualRetryAt: optionalTime,
    manualAssigneeId: optionalId,
    summary: line(2000),
    key,
  }),
  z.object({
    operation: z.literal('linkEquipmentAccount'),
    equipmentId: id,
    revision,
    userId: id,
  }),
  z.object({
    operation: z.literal('setService'),
    equipmentId: id,
    revision: revision.optional(),
    nextServiceOn: date,
  }),
  z.object({
    operation: z.literal('clearService'),
    equipmentId: id,
    revision,
  }),
  z.object({
    operation: z.literal('role'),
    userId: id,
    expectedRole: z.enum(['user', 'manager', 'admin']),
    role: z.enum(['user', 'manager', 'admin']),
    expectedAssignments: z.hash('sha256').optional(),
    assignmentDestination: z
      .union([z.literal('unassigned'), id], {
        error: 'Выберите сотрудника или оставьте заявки без ответственного.',
      })
      .optional(),
  }),
  z.object({
    operation: z.literal('linkAccount'),
    requestId: id,
    revision,
    userId: id,
    key: z.uuid(),
  }),
  z.object({ operation: z.literal('unlink'), ...base, reason: line(500) }),
  z.object({
    operation: z.literal('relinkAccount'),
    requestId: id,
    revision,
    userId: id,
    reason: line(500),
    expectedEquipmentId: optionalId,
    expectedRelatedIds: z.string().regex(/^(\d+(,\d+)*)?$/),
    key: z.uuid(),
  }),
]);
type Command = z.infer<typeof officeCommandSchema>;
export type OfficeCommand<
  Operation extends Command['operation'] = Command['operation'],
> = Extract<Command, { operation: Operation }>;
