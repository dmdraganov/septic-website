import z from 'zod';
import { consentSchema } from '@/modules/legal-documents/presentation/lib/consent-schema';

const photoRequirements = 'Выберите JPG, PNG или WebP размером до 2 МБ';

export const reviewPhotoSchema = z
  .file({ error: 'Добавьте фото автора отзыва' })
  .min(1, 'Файл пустой. Выберите другую фотографию')
  .max(2 * 1024 * 1024, photoRequirements)
  .mime(['image/jpeg', 'image/png', 'image/webp'], photoRequirements);

export const reviewFormSchema = z.object({
  name: z.string().trim().min(1, 'Введите имя'),
  avatar: reviewPhotoSchema.nullable().pipe(reviewPhotoSchema),
  model: z.string(),
  text: z.string().trim().min(1, 'Напишите текст отзыва'),
  consent: z.boolean().pipe(consentSchema),
});
