import z from 'zod';
import { consentSchema } from '@/modules/legal-documents/presentation/lib/consent-schema';

import { phoneSchema } from '@/shared/domain/phone';
import { phoneInputSchema } from '@/shared/presentation/lib/phone-input';

export const requestDraftSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Введите имя')
    .max(100, 'Имя — не более 100 символов'),
  phone: phoneSchema,
  locality: z
    .string()
    .trim()
    .min(1, 'Укажите населённый пункт')
    .max(50, 'Населённый пункт — не более 50 символов'),
  address: z
    .string()
    .trim()
    .max(255, 'Адрес — не более 255 символов')
    .optional(),
  topicId: z
    .number({ error: 'Выберите тему обращения' })
    .int()
    .positive('Выберите тему обращения'),
  productId: z.number().int().positive().nullable(),
  text: z.string().trim().max(255, 'Комментарий — не более 255 символов'),
});

const requestSchemaWithConsent = requestDraftSchema.extend({
  consent: z.boolean().pipe(consentSchema),
});

export const requestFormSchema = requestSchemaWithConsent.extend({
  phone: phoneInputSchema,
});

export const requestSubmissionSchema = requestSchemaWithConsent.extend({
  consentVersionId: z
    .number({ error: 'Откройте актуальное согласие и подтвердите его.' })
    .int()
    .positive(),
});
