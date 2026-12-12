import { Suspense } from 'react';
import { SkeletonStatus } from '@/shared/presentation/components/Skeleton';
import { AccountListSkeleton } from './AccountListSkeleton';
import Link from 'next/link';
import { MessageSquare } from 'lucide-react';
import { accountSections } from '@/shared/presentation/data/account-sections';
import { reviewPublicationDocumentHref } from '@/modules/legal-documents/domain/legal-document-kind';
import { getClientReviews } from '../../infra/client-account.queries';
import styles from './service-dashboard.module.css';
import { accountDate as date } from '../../domain/service-account';

const reviewStatus = {
  new: 'На модерации',
  accepted: 'Одобрен',
  rejected: 'Отклонён',
} as const;

export function AccountReviews({ userId }: { userId: number }) {
  return (
    <div className={styles.panel}>
      <Suspense
        fallback={
          <>
            <SkeletonStatus>Загружаем данные…</SkeletonStatus>
            <AccountListSkeleton />
          </>
        }
      >
        <AccountReviewsData userId={userId} />
      </Suspense>
    </div>
  );
}
async function AccountReviewsData({ userId }: { userId: number }) {
  const reviews = await getClientReviews(userId);
  return (
    <>
      {reviews.length ? (
        <ul className={styles.list}>
          {reviews.map((review) => (
            <li key={review.id}>
              <div className={styles.row}>
                <time
                  className="caption"
                  dateTime={review.createdAt.toISOString()}
                >
                  {date.format(review.createdAt)}
                </time>
                <span className={styles.badge} data-status={review.status}>
                  {reviewStatus[review.status]}
                </span>
                <span
                  className={styles.badge}
                  data-status={review.published ? 'accepted' : undefined}
                >
                  {review.published ? 'На сайте' : 'Не опубликован'}
                </span>
              </div>
              <p className={styles.reviewText}>{review.text}</p>
            </li>
          ))}
        </ul>
      ) : (
        <div className={styles.empty}>
          <MessageSquare size={24} aria-hidden="true" />
          <div>
            <h2>Отзывов пока нет</h2>
            <p>После завершения работ вы сможете оставить отзыв в заявке.</p>
            <Link className="text-button" href={accountSections.requests.href}>
              К обращениям
            </Link>
          </div>
        </div>
      )}
      {reviews.length > 0 && (
        <p className="caption">
          Чтобы прекратить публикацию отзыва, воспользуйтесь контактом из{' '}
          <Link href={reviewPublicationDocumentHref()}>
            согласия на публикацию
          </Link>
          .
        </p>
      )}
    </>
  );
}
