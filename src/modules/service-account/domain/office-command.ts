import z from 'zod';
import { isoDay } from './office-date';
import { estimateAmountPattern } from './request-estimate';
import { russianPhoneSchema } from '@/shared/domain/phone';

const id = z.coerce.number().int().positive().max(2147483647);
const optionalId = z.preprocess((value) => value || undefined, id.optional());
const line = (max: number, message = 'Заполните поле') =>
  z.string().trim().min(1, message).max(max);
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
  .regex(estimateAmountPattern, 'Укажите сумму в рублях');
const revision = z.coerce.number().int().nonnegative().max(2147483647);
const key = z.uuid().optional();
const base = { requestId: id, revision: revision.optional() };
const clientClosureNote = z.string().trim().max(500).optional();
export const officeCommandSchema = z.discriminatedUnion('operation', [
  z
    .object({
      operation: z.literal('manualRequest'),
      key: z.uuid(),
      name: line(100, 'Укажите имя клиента.'),
      phone: russianPhoneSchema,
      topicId: z.coerce
        .number()
        .int()
        .positive('Выберите тему заявки')
        .max(2147483647),
      locality: line(50, 'Укажите населённый пункт.'),
      address: z.string().trim().max(255),
      text: z.string().trim().max(255),
      source: z.enum(['phone', 'messenger']),
      evidence: line(500, 'Укажите, как клиент подтвердил согласие.'),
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
      z.enum(['keep', 'retry', 'clear']).optional()
    ),
    continueTo: z.preprocess(
      (value) => value || undefined,
      z.literal('outcome').optional()
    ),
    contactAt: optionalTime,
    key,
  }),
  z.object({ operation: z.literal('note'), ...base, summary: line(2000), key }),
  z.object({
    operation: z.literal('changeObject'),
    ...base,
    locality: line(50),
    address: z.string().trim().max(255),
  }),
  z.object({ operation: z.literal('reopen'), ...base, reason: line(500) }),
  z.object({
    operation: z.literal('estimate'),
    ...base,
    equipment: amount,
    installation: amount,
    extras: amount,
  }),
  z.object({
    operation: z.literal('finish'),
    ...base,
    key: z.uuid(),
    outcome: line(2000),
    performedOn: z.preprocess((value) => value || undefined, date.optional()),
    productId: optionalId,
  }),
  z.object({
    operation: z.literal('close'),
    ...base,
    closeReason: z.enum(['declined', 'duplicate', 'unreachable', 'other']),
    summary: line(2000),
    clientClosureNote,
  }),
  z.object({
    operation: z.literal('correct'),
    ...base,
    summary: line(2000),
    reason: line(500),
    clientClosureNote,
    closeReason: z.preprocess(
      (v) => v || undefined,
      z.enum(['declined', 'duplicate', 'unreachable', 'other']).optional()
    ),
    performedOn: z.preprocess((v) => v || undefined, date.optional()),
    productId: optionalId,
  }),
  z.object({
    operation: z.literal('role'),
    userId: id,
    expectedRole: z.enum(['user', 'manager', 'admin']),
    role: z.enum(['user', 'manager', 'admin']),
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
    key: z.uuid(),
  }),
]);
type Command = z.infer<typeof officeCommandSchema>;
export type OfficeCommand<
  Operation extends Command['operation'] = Command['operation'],
> = Extract<Command, { operation: Operation }>;
