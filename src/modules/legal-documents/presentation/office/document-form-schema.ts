import z from 'zod';

export const documentFormSchema = z.object({
  markdown: z
    .string()
    .trim()
    .min(1, 'Введите текст документа.')
    .max(100000, 'Сократите текст до 100 000 символов.'),
  key: z.uuid().optional(),
});
