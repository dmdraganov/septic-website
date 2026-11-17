import { notFound } from 'next/navigation';
import {
  reviewAuthorState,
  reviewConsentText,
  reviewConsentVersion,
} from '../../application/review-publication';
import { reviewConsentAction } from '@/modules/reviews/presentation/actions/review-consent';
import {
  HiddenFields as Hidden,
  ActionForm,
} from '@/shared/presentation/components/forms/ActionForm';

const consentSnapshotFields = ['version'];

export async function ReviewPermission({
  owner,
}: {
  owner: { token: string } | { userId: number; reviewId: string };
}) {
  const state = await reviewAuthorState(owner);
  if (!state) notFound();
  const allowed = Boolean(state.consent && !state.revoked);
  const action = reviewConsentAction.bind(
    null,
    'token' in owner ? owner : { reviewId: owner.reviewId }
  );
  return (
    <div className="action-form-panel">
      <p>{reviewConsentText}</p>
      <ActionForm
        action={action}
        snapshotFields={consentSnapshotFields}
        submit={allowed ? 'Отозвать согласие' : 'Разрешить публикацию'}
        confirmation={
          allowed
            ? 'После отзыва согласия фото и текст отзыва будут скрыты.'
            : undefined
        }
      >
        <Hidden
          fields={{
            operation: allowed ? 'withdraw' : 'grant',
            version: reviewConsentVersion,
          }}
        />
        {!allowed && (
          <label className="action-check">
            <input type="checkbox" name="permission" required />
            Разрешаю публикацию отзыва *
          </label>
        )}
      </ActionForm>
    </div>
  );
}
