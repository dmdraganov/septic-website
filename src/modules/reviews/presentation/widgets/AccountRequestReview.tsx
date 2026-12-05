import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { reviewRepository } from '../../infra/repositories/review.repo';
import { ReviewForm } from './ReviewForm';
import { ReviewFormFrame } from './ReviewFormFrame';
import { getReviewPublicationTerms } from '../../application/review-publication-terms';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { FieldSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { profileAvatarPath } from '@/shared/domain/media/image';
import { accountSections } from '@/shared/presentation/data/account-sections';
import styles from '@/shared/presentation/styles/account-subpage.module.css';

export function AccountRequestReview({
  requestId,
  user,
}: {
  requestId: number;
  user: { id: number; name: string; avatarPath: string | null };
}) {
  const available = reviewRepository.canReview(requestId, user.id);
  return (
    <div className={styles.subpage}>
      <Link
        className={`text-button ${styles.back}`}
        href={accountSections.requests.href}
      >
        <ArrowLeft size={20} aria-hidden="true" />К обращениям
      </Link>
      <div className={styles.formPanel}>
        <ReviewFormFrame accountReview>
          <AsyncRegion
            value={available}
            resetKey={String(requestId)}
            label="Проверяем возможность оставить отзыв…"
            fallback={
              <>
                {['Ваше имя', 'Фото автора', 'Отзыв'].map((label) => (
                  <FieldSkeleton key={label} label={label} />
                ))}
              </>
            }
          >
            {(available) =>
              available ? (
                <ReviewForm
                  showHeading={false}
                  source={{ requestId }}
                  publicationTerms={getReviewPublicationTerms()}
                  name={user.name}
                  avatarPath={profileAvatarPath(user.avatarPath)}
                />
              ) : (
                <>
                  <h2>Отзыв недоступен</h2>
                  <p className="muted">
                    Оставить отзыв можно после выполнения своей заявки, если по
                    ней ещё нет отзыва.
                  </p>
                </>
              )
            }
          </AsyncRegion>
        </ReviewFormFrame>
      </div>
    </div>
  );
}
