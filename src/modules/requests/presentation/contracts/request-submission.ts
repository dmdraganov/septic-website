import z from 'zod';
import { consentSchema } from '@/modules/legal-documents/domain/consent-schema';

import { phoneSchema } from '@/shared/domain/phone';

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
    .min(1, 'Укажите, где находится участок')
    .max(50, 'Местоположение участка — не более 50 символов'),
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

export const requestSchemaWithConsent = requestDraftSchema.extend({
  consent: z.boolean().pipe(consentSchema),
});

export const requestSubmissionSchema = requestSchemaWithConsent.extend({
  submissionId: z.uuid({ error: 'Укажите корректный идентификатор отправки.' }),
  consentVersionId: z
    .number({ error: 'Откройте актуальное согласие и подтвердите его.' })
    .int()
    .positive(),
});

export type RequestSubmissionInput = z.infer<typeof requestSubmissionSchema>;
