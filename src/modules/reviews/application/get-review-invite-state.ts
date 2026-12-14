import {
  reviewInviteTokenPattern,
  type ReviewInviteUnavailable,
} from '../domain/review-invite';
import { isReviewable } from '@/modules/service-account/domain/service-account';
import { reviewRepository } from '../infra/repositories/review.repo';

export async function getReviewInviteState(
  token: string
): Promise<'available' | ReviewInviteUnavailable> {
  if (!reviewInviteTokenPattern.test(token)) return 'invalid';
  try {
    const invite = await reviewRepository.findInvite(token);
    if (!invite || invite.revokedAt) return 'invalid';
    if (invite.consumedAt || invite.reviewId) return 'used';
    if (!isReviewable(invite.status)) return 'invalid';
    return invite.expiresAt.getTime() <= Date.now() ? 'expired' : 'available';
  } catch {
    return 'error';
  }
}
