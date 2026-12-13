import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { reviewRepository } from '../../infra/repositories/review.repo';
import { ReviewForm } from './ReviewForm';
import { ReviewFormFrame } from './ReviewFormFrame';
import { getCurrentReviewPublicationDocument } from '@/modules/legal-documents/application/read-legal-documents';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { FieldSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { profileAvatarPath } from '@/shared/domain/media/image';
import {
  accountRequestHref,
  accountSections,
} from '@/shared/presentation/data/account-sections';
import styles from '../styles/account-request-review.module.css';

export function AccountRequestReview({
  requestId,
  user,
}: {
  requestId: number;
  user: {
    id: number;
    name: string;
    surname: string | null;
    patronymic: string | null;
    email: string;
    avatarPath: string | null;
  };
}) {
  const review = Promise.all([
    reviewRepository.getAccountReviewRequest(requestId, user.id),
    getCurrentReviewPublicationDocument(),
  ]);
  return (
    <div className={styles.requestReview}>
      <Link
        className={`text-button ${styles.backLink}`}
        href={accountSections.reviews.href}
      >
        <ChevronLeft size={18} aria-hidden="true" />
        <span>К отзывам</span>
      </Link>
      <ReviewFormFrame accountReview>
        <div className={styles.formPanel}>
          <AsyncRegion
            value={review}
            resetKey={String(requestId)}
            label="Проверяем возможность оставить отзыв…"
            fallback={
              <>
                {['Имя в отзыве', 'ФИО', 'Почта', 'Фото автора', 'Отзыв'].map(
                  (label) => (
                    <FieldSkeleton key={label} label={label} />
                  )
                )}
              </>
            }
          >
            {([request, document]) => (
              <>
                {request && (
                  <div className={styles.reviewRequest}>
                    <div>
                      <p className="caption">Заявка № {requestId}</p>
                      <strong>{request.topic}</strong>
                    </div>
                    <Link
                      className="text-button"
                      href={accountRequestHref(requestId)}
                    >
                      К заявке
                    </Link>
                  </div>
                )}
                {request?.available ? (
                  <ReviewForm
                    showHeading={false}
                    source={{ requestId }}
                    publicationDocumentId={document?.id ?? null}
                    name={user.name}
                    surname={user.surname}
                    patronymic={user.patronymic}
                    email={user.email}
                    avatarPath={profileAvatarPath(user.avatarPath)}
                  />
                ) : (
                  <>
                    <h2 className={styles.unavailableTitle}>
                      Отзыв недоступен
                    </h2>
                    <p className="muted">
                      Оставить отзыв можно после выполнения своей заявки, если
                      по ней ещё нет отзыва.
                    </p>
                  </>
                )}
              </>
            )}
          </AsyncRegion>
        </div>
      </ReviewFormFrame>
    </div>
  );
}
