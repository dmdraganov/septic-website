import z from 'zod';
import {
  reviewConsentVersion,
  reviewPublicationAuthorSchema,
} from '../../domain/review-consent';
import { reviewInviteTokenPattern } from '../../domain/review-invite';
import { reviewFieldsSchema } from './review-fields';

const positiveId = z.coerce.number().int().positive().max(2_147_483_647);
export const reviewSubmissionSchema = reviewFieldsSchema
  .extend({
    submissionId: z.uuid().optional(),
    consentVersionId: positiveId,
    publicationConsentVersion: z
      .literal(reviewConsentVersion, {
        error: 'Разрешение на публикацию обновилось. Перезагрузите страницу.',
      })
      .optional(),
    publication: reviewPublicationAuthorSchema
      .extend({ revision: z.hash('sha256') })
      .optional(),
    expectedAvatarPath: z.string().max(200).optional(),
  })
  .refine(
    ({ publicationConsentVersion, publication }) =>
      Boolean(publicationConsentVersion) === Boolean(publication),
    'Укажите данные для отдельного согласия на публикацию отзыва.'
  )
  .and(
    z.union(
      [
        z.object({
          token: z
            .string()
            .regex(
              reviewInviteTokenPattern,
              'Ссылка для отзыва недействительна.'
            ),
          requestId: z.never().optional(),
        }),
        z.object({ token: z.never().optional(), requestId: positiveId }),
      ],
      { error: 'Укажите действующее приглашение или заявку.' }
    )
  );
