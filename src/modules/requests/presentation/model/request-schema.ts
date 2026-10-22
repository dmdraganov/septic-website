import z from 'zod';
import { consentSchema } from '@/shared/presentation/lib/validation';
import { topics } from '../data/topics';

const phoneError = 'Проверьте номер: от 10 до 15 цифр';

const phoneSchema = z
  .string()
  .trim()
  .min(1, 'Укажите телефон для связи')
  .pipe(
    z
      .string()
      .regex(/^[+\d\s().-]+$/, phoneError)
      .refine((phone) => {
        const digitCount = phone.replace(/\D/g, '').length;
        return digitCount >= 10 && digitCount <= 15;
      }, phoneError)
  );

export const requestDraftSchema = z.object({
  name: z.string().trim().min(1, 'Введите имя'),
  phone: phoneSchema,
  town: z.string().trim().min(1, 'Укажите населённый пункт'),
  topic: z.enum(topics, { error: 'Выберите тему обращения' }),
  model: z.string(),
  comment: z.string(),
});

export const requestFormSchema = requestDraftSchema.extend({
  consent: z.boolean().pipe(consentSchema),
});
