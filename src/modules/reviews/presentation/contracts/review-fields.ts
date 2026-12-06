import z from 'zod';
import { consentSchema } from '@/modules/legal-documents/domain/consent-schema';

export const reviewFieldsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Введите имя')
    .max(100, 'Имя — не более 100 символов'),
  text: z
    .string()
    .trim()
    .min(1, 'Напишите текст отзыва')
    .max(400, 'Отзыв — не более 400 символов'),
  consent: z.boolean().pipe(consentSchema),
  publicationConsent: z
    .boolean()
    .pipe(z.literal(true, { error: 'Дайте согласие на публикацию отзыва' })),
});
