import z from 'zod';
import { consentSchema } from '@/shared/presentation/lib/validation';

const phoneError = 'Проверьте номер: от 10 до 15 цифр';

export const requestDraftSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Введите имя')
    .max(100, 'Имя — не более 100 символов'),
  phone: z
    .string()
    .trim()
    .min(1, 'Укажите телефон для связи')
    .max(30, 'Телефон должен содержать не более 30 символов')
    .regex(/^[+\d\s().-]+$/, phoneError)
    .refine((phone) => {
      const digitCount = phone.replace(/\D/g, '').length;
      return digitCount >= 10 && digitCount <= 15;
    }, phoneError),
  locality: z
    .string()
    .trim()
    .min(1, 'Укажите населённый пункт')
    .max(50, 'Населённый пункт — не более 50 символов'),
  topicId: z
    .number({ error: 'Выберите тему обращения' })
    .int()
    .positive('Выберите тему обращения'),
  productId: z.number().int().positive().nullable(),
  text: z.string().trim().max(255, 'Комментарий — не более 255 символов'),
});

export const requestFormSchema = requestDraftSchema.extend({
  consent: z.boolean().pipe(consentSchema),
});
