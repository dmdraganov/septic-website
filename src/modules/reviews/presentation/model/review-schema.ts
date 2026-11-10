import z from 'zod';
import { consentSchema } from '@/modules/legal-documents/presentation/lib/consent-schema';
import { avatarMaxBytes, imageMimeTypes } from '@/shared/domain/media/image';

const photoRequirements = 'Выберите JPG, PNG или WebP размером до 2 МБ';

export const reviewPhotoSchema = z
  .file({ error: 'Добавьте фото автора отзыва' })
  .min(1, 'Файл пустой. Выберите другую фотографию')
  .max(avatarMaxBytes, photoRequirements)
  .mime([...imageMimeTypes], photoRequirements);

export const reviewFieldsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Введите имя')
    .max(100, 'Имя — не более 100 символов'),
  model: z.string(),
  text: z
    .string()
    .trim()
    .min(1, 'Напишите текст отзыва')
    .max(400, 'Отзыв — не более 400 символов'),
  consent: z.boolean().pipe(consentSchema),
});

export function createReviewFormSchema(hasProfileAvatar: boolean) {
  return reviewFieldsSchema.extend({
    avatar: reviewPhotoSchema
      .nullable()
      .pipe(
        hasProfileAvatar ? reviewPhotoSchema.nullable() : reviewPhotoSchema
      ),
  });
}
