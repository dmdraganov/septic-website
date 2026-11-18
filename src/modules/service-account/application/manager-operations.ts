import z from 'zod';
import { requireRole } from '@/modules/auth/application/require-role';
import { manageReview } from '@/modules/reviews/application/review-publication';
import { reviewRepository } from '@/modules/reviews/infra/repositories/review.repo';
import { db } from '@/shared/infra/db/db';
import { executeOfficeCommand } from './office-commands';
import { OfficeError, staffRoles } from '@/shared/domain/office-operation';
import {
  officeAudit,
  runOfficeCommandOnce,
} from '@/shared/infra/db/office-operation';
import { serviceId } from '../domain/service-account';

const operationSchema = z.object({ operation: z.string() });

export async function executeManagerServiceCommand(
  token: string | null | undefined,
  input: unknown
): Promise<{
  id: number | string;
  equipmentId?: number;
  path?: string;
  replayed?: boolean;
}> {
  const { operation } = operationSchema.parse(input);
  if (operation === 'start') {
    const actor = await requireRole(token, staffRoles);
    const { requestId } = z.object({ requestId: serviceId }).parse(input);
    return executeOfficeCommand(token, {
      operation: 'assign',
      assigneeId: actor.id,
      takeNew: true,
      requestId,
    });
  }
  if (operation === 'moderateReview') {
    const { reviewId, status } = z
      .object({ reviewId: z.uuid(), status: z.enum(['accepted', 'rejected']) })
      .parse(input);
    await manageReview(
      token ?? undefined,
      reviewId,
      status === 'accepted' ? 'accept' : 'reject'
    );
    return { id: reviewId };
  }
  if (operation === 'issueReviewInvite') {
    const actor = await requireRole(token, staffRoles);
    const { requestId, key, expectedActiveInviteId } = z
      .object({
        requestId: serviceId,
        key: z.uuid().optional(),
        expectedActiveInviteId: z.coerce.number().int().min(0).max(2147483647),
      })
      .parse(input);
    return db.transaction(async (tx) =>
      runOfficeCommandOnce(
        tx,
        actor.id,
        key,
        { operation, requestId, expectedActiveInviteId },
        async () => {
          const invite = await reviewRepository.createForCompletedRequest(
            tx,
            requestId,
            expectedActiveInviteId
          );
          if (!invite)
            throw new OfficeError(
              'Приглашение доступно для завершённой заявки без отзыва.'
            );
          await officeAudit(tx, actor.id, operation, requestId, {
            from: invite.replaced ?? null,
            to: invite.id,
          });
          return { id: requestId, path: '/reviews/invite/' + invite.token };
        }
      )
    );
  }
  return executeOfficeCommand(token, input);
}
