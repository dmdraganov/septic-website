import z from 'zod';
import { reviewInviteTokenPattern } from '../../domain/review-invite';
import { reviewFieldsSchema } from './review-fields';

const positiveId = z.coerce.number().int().positive().max(2_147_483_647);
export const reviewSubmissionSchema = reviewFieldsSchema
  .extend({
    submissionId: z.uuid().optional(),
    consentVersionId: positiveId,
    expectedAvatarPath: z.string().max(200).optional(),
  })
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
