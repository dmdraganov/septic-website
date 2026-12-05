import z from 'zod';
import { avatarMaxBytes, imageMimeTypes } from '@/shared/domain/media/image';
import { reviewFieldsSchema } from '../contracts/review-fields';
import {
  initialReviewPublicationAuthor,
  reviewPublicationAuthorSchema,
} from '../../domain/review-consent';

const photoRequirements = 'Выберите JPG, PNG или WebP размером до 2 МБ';

export const reviewPhotoSchema = z
  .file({ error: 'Добавьте фото автора отзыва' })
  .min(1, 'Файл пустой. Выберите другую фотографию')
  .max(avatarMaxBytes, photoRequirements)
  .mime([...imageMimeTypes], photoRequirements);

export function createReviewFormSchema(hasProfileAvatar: boolean) {
  return reviewFieldsSchema
    .extend({
      publicationConsent: z.boolean().default(false),
      publication: z
        .object({
          fullName: z.string(),
          email: z.string(),
          showName: z.boolean(),
          showPhoto: z.boolean(),
          restrictReuse: z.boolean(),
          conditions: z.string(),
        })
        .default(initialReviewPublicationAuthor),
      avatar: reviewPhotoSchema
        .nullable()
        .pipe(
          hasProfileAvatar ? reviewPhotoSchema.nullable() : reviewPhotoSchema
        ),
    })
    .superRefine(({ publicationConsent, publication }, context) => {
      if (!publicationConsent) return;
      const result = reviewPublicationAuthorSchema.safeParse(publication);
      if (!result.success)
        for (const issue of result.error.issues)
          context.addIssue({ ...issue, path: ['publication', ...issue.path] });
    });
}
