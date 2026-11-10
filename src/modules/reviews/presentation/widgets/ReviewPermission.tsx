import { notFound } from 'next/navigation';
import {
  reviewAuthorState,
  reviewConsentText,
  reviewConsentVersion,
} from '../../application/review-publication';
import { reviewConsentAction } from '@/modules/service-account/presentation/office/customer-actions';
import {
  Hidden,
  OfficeForm,
} from '@/modules/service-account/presentation/office/OfficeForm';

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
    <div className="office-public-form">
      <p>{reviewConsentText}</p>
      <OfficeForm
        action={action}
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
          <label className="office-check">
            <input type="checkbox" name="permission" required />
            Разрешаю публикацию отзыва *
          </label>
        )}
      </OfficeForm>
    </div>
  );
}
