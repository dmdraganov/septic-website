import { getSessionUser } from '@/modules/auth/presentation/http-session';
import { authPageHref } from '@/modules/auth/presentation/return-to';
import { profileAvatarPath } from '@/shared/domain/media/image';
import { getReviewInviteState } from '../../application/get-review-invite-state';
import { ReviewInvitationUnavailable } from '../components/ReviewInvitationUnavailable';
import { ReviewForm } from './ReviewForm';

export async function ReviewInvitation({ token }: { token: string }) {
  const state = await getReviewInviteState(token);
  if (state !== 'available')
    return <ReviewInvitationUnavailable state={state} />;

  const user = await getSessionUser().catch(() => undefined);
  if (user === undefined) return <ReviewInvitationUnavailable state="error" />;

  return (
    <ReviewForm
      source={{ token }}
      name={user?.name ?? ''}
      avatarPath={profileAvatarPath(user?.avatarPath)}
      loginHref={
        user ? undefined : authPageHref('/login', `/reviews/invite/${token}`)
      }
    />
  );
}
