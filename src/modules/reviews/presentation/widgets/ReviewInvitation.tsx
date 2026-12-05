import { getSessionUser } from '@/modules/auth/presentation/http-session';
import { authPageHref } from '@/modules/auth/presentation/return-to';
import { profileAvatarPath } from '@/shared/domain/media/image';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { FieldSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { getReviewInviteState } from '../../application/get-review-invite-state';
import { ReviewInvitationUnavailable } from '../components/ReviewInvitationUnavailable';
import { ReviewForm } from './ReviewForm';
import { ReviewFormFrame } from './ReviewFormFrame';
import { getReviewPublicationTerms } from '../../application/review-publication-terms';

async function invitationState(token: string) {
  const state = await getReviewInviteState(token);
  if (state !== 'available') return { state } as const;
  const user = await getSessionUser().catch(() => undefined);
  return user === undefined
    ? { state: 'error' as const }
    : { state: 'available' as const, user };
}

export function ReviewInvitation({ token }: { token: string }) {
  return (
    <AsyncRegion
      value={invitationState(token)}
      resetKey={token}
      label="Проверяем приглашение…"
      errorFallback={<ReviewInvitationUnavailable state="error" />}
      fallback={
        <ReviewFormFrame>
          {['Ваше имя', 'Фото автора', 'Отзыв'].map((label) => (
            <FieldSkeleton key={label} label={label} />
          ))}
        </ReviewFormFrame>
      }
    >
      {(result) =>
        result.state !== 'available' ? (
          <ReviewInvitationUnavailable state={result.state} />
        ) : (
          <ReviewFormFrame>
            <ReviewForm
              showHeading={false}
              source={{ token }}
              publicationTerms={getReviewPublicationTerms()}
              name={result.user?.name ?? ''}
              avatarPath={profileAvatarPath(result.user?.avatarPath)}
              loginHref={
                result.user
                  ? undefined
                  : authPageHref('/login', `/reviews/invite/${token}`)
              }
            />
          </ReviewFormFrame>
        )
      }
    </AsyncRegion>
  );
}
