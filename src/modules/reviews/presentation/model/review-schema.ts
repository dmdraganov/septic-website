import z from 'zod';
import { avatarMaxBytes, imageMimeTypes } from '@/shared/domain/media/image';
import { reviewFieldsSchema } from '../contracts/review-fields';

const photoRequirements = 'Выберите JPG, PNG или WebP размером до 2 МБ';

export const reviewPhotoSchema = z
  .file({ error: 'Добавьте фото автора отзыва' })
  .min(1, 'Файл пустой. Выберите другую фотографию')
  .max(avatarMaxBytes, photoRequirements)
  .mime([...imageMimeTypes], photoRequirements);

export function createReviewFormSchema(hasProfileAvatar: boolean) {
  return reviewFieldsSchema.extend({
    publicationConsent: z.boolean().optional(),
    avatar: reviewPhotoSchema
      .nullable()
      .pipe(
        hasProfileAvatar ? reviewPhotoSchema.nullable() : reviewPhotoSchema
      ),
  });
}
