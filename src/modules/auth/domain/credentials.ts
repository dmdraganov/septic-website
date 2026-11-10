import z from 'zod';
import { cyrillicNameSchema } from '@/shared/domain/person-name';
import { phoneSchema } from '@/shared/domain/phone';

export const credentialLimits = {
  email: 100,
  name: 25,
  passwordMin: 8,
  passwordMax: 128,
} as const;

export const loginSchema = z.strictObject({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(credentialLimits.email)
    .pipe(z.email()),
  password: z.string().min(1).max(credentialLimits.passwordMax),
});

export const registrationSchema = loginSchema.extend({
  phone: phoneSchema,
  name: cyrillicNameSchema('имя')
    .min(1, 'Укажите имя.')
    .max(
      credentialLimits.name,
      `Введите не более ${credentialLimits.name} символов.`
    ),
  password: z
    .string()
    .min(credentialLimits.passwordMin)
    .max(credentialLimits.passwordMax),
  consent: z.literal(true),
  consentVersionId: z.int32().positive(),
});

export const emailCodeSchema = z.strictObject({
  id: z.uuid(),
  code: z.string().regex(/^\d{6}$/),
});

export const passwordResetSchema = emailCodeSchema.extend({
  password: registrationSchema.shape.password,
});
