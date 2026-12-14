import { getSessionUser } from '@/modules/auth/presentation/http-session';
import { authPageHref } from '@/modules/auth/presentation/return-to';
import { profileAvatarPath } from '@/shared/domain/media/image';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { FieldSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { getReviewInviteState } from '../../application/get-review-invite-state';
import { ReviewInvitationUnavailable } from '../components/ReviewInvitationUnavailable';
import { ReviewForm } from './ReviewForm';
import { ReviewFormFrame } from './ReviewFormFrame';
import { getCurrentReviewPublicationDocument } from '@/modules/legal-documents/application/read-legal-documents';

async function invitationState(token: string) {
  const state = await getReviewInviteState(token);
  if (state !== 'available') return { state } as const;
  const [user, document] = await Promise.all([
    getSessionUser().catch(() => undefined),
    getCurrentReviewPublicationDocument(),
  ]);
  return user === undefined
    ? { state: 'error' as const }
    : {
        state: 'available' as const,
        user,
        publicationDocumentId: document?.id ?? null,
      };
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
          {['Имя в отзыве', 'ФИО', 'Почта', 'Фото автора', 'Отзыв'].map(
            (label) => (
              <FieldSkeleton key={label} label={label} />
            )
          )}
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
              publicationDocumentId={result.publicationDocumentId}
              name={result.user?.name ?? ''}
              surname={result.user?.surname}
              patronymic={result.user?.patronymic}
              email={result.user?.email ?? ''}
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
