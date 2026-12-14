import z from 'zod';
import { productDischargeTypeSchema } from './discharge-type';

const id = z.coerce.number().int().positive().max(2147483647);
const version = z.coerce.number().int().min(0).max(2147483647);
const numeric = z
  .string()
  .trim()
  .min(1, 'Заполните это поле.')
  .transform((value) => Number(value.replace(',', '.')));
const integer = numeric.pipe(
  z
    .int({ error: 'Введите целое число.' })
    .min(1, 'Укажите число от 1.')
    .max(2147483647)
);
const real = z.number({ error: 'Введите число.' }).max(3.4028234663852886e38);

const gallery = { id, version, index: version };

export const officeProductFormSchema = z.discriminatedUnion('operation', [
  z
    .object({
      operation: z.literal('save'),
      id: id.optional(),
      version: version.default(0),
      key: z.uuid().optional(),
      back: z.string().max(4096).optional(),
      dataSignature: z.hash('sha256').optional(),
      name: z
        .string()
        .trim()
        .min(1, 'Введите название модели.')
        .max(65, 'Сократите название до 65 символов.'),
      slug: z
        .string()
        .trim()
        .toLowerCase()
        .max(50, 'Сократите адрес до 50 символов.')
        .regex(/^[a-z0-9-]+$/, 'Используйте латинские буквы, цифры и дефисы.'),
      summary: z
        .string()
        .max(100, 'Сократите описание до 100 символов.')
        .optional(),
      description: z.string().optional(),
      price: z
        .string()
        .trim()
        .regex(
          /^\d{1,8}([.,]\d{1,2})?$/,
          'Укажите цену в рублях, до 8 цифр и 2 знаков после запятой.'
        )
        .transform((value) => value.replace(',', '.'))
        .refine((value) => Number(value) > 0, 'Укажите цену больше нуля.'),
      dischargeType: productDischargeTypeSchema,
      heightMm: integer,
      widthMm: integer,
      lengthMm: integer,
      usersMin: integer,
      usersMax: integer,
      weightKg: integer,
      peakFlowL: integer,
      depthInflowCm: integer,
      performanceM3PerDay: numeric.pipe(
        real.positive('Укажите производительность больше нуля.')
      ),
      energyConsumptionKwtPerDay: numeric.pipe(
        real.nonnegative('Укажите число от 0.')
      ),
    })
    .refine(({ usersMin, usersMax }) => usersMax >= usersMin, {
      path: ['usersMax'],
      message: 'Максимум не может быть меньше минимума.',
    })
    .transform(
      ({ operation, id, version, key, dataSignature, back, ...draft }) => ({
        operation,
        id,
        version,
        key,
        dataSignature,
        back,
        draft,
      })
    ),
  z.object({ operation: z.enum(['archive', 'restore']), id }),
  z.object({ operation: z.enum(['recommend', 'unrecommend']), id }),
  z.object({
    operation: z.literal('deleteDraft'),
    id,
    version,
    back: z.string().max(4096).optional(),
  }),
  z.object({ operation: z.enum(['remove', 'up', 'down']), ...gallery }),
  z.object({ operation: z.literal('move'), ...gallery, to: version }),
  z.object({
    operation: z.literal('editPhotoAlt'),
    ...gallery,
    alt: z.string().trim().max(250),
  }),
]);
