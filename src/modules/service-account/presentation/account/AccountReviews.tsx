import Link from 'next/link';
import { MessageSquare } from 'lucide-react';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { ReloadDataNotice } from '@/shared/presentation/components/ReloadDataNotice';
import {
  accountRequestHref,
  accountSections,
} from '@/shared/presentation/data/account-sections';
import { reviewPublicationDocumentHref } from '@/modules/legal-documents/domain/legal-document-kind';
import {
  getClientReviewOpportunity,
  getClientReviews,
} from '../../infra/client-account.queries';
import { accountDate as date } from '../../domain/service-account';
import { AccountListSkeleton } from './AccountListSkeleton';
import { AccountReviewPrompt } from './AccountReviewPrompt';
import styles from './service-dashboard.module.css';

const reviewStatus = {
  new: 'На модерации',
  accepted: 'Одобрен, не опубликован',
  rejected: 'Отклонён',
  published: 'Опубликован',
} as const;

export function AccountReviews({ userId }: { userId: number }) {
  return (
    <div className={styles.reviews}>
      <AsyncRegion
        value={getClientReviewOpportunity(userId)}
        label={null}
        fallback={null}
        errorFallback={null}
        errorOperation="account.load_review_opportunity"
      >
        {(opportunity) =>
          opportunity ? <AccountReviewPrompt {...opportunity} /> : null
        }
      </AsyncRegion>
      <div className={styles.panel}>
        <AsyncRegion
          value={getClientReviews(userId)}
          label="Загружаем отзывы…"
          fallback={<AccountListSkeleton />}
          errorOperation="account.load_reviews"
          errorFallback={
            <div className={styles.panelBody}>
              <ReloadDataNotice message="Не удалось загрузить отзывы." />
            </div>
          }
        >
          {(reviews) => <AccountReviewsData reviews={reviews} />}
        </AsyncRegion>
      </div>
    </div>
  );
}
function AccountReviewsData({
  reviews,
}: {
  reviews: Awaited<ReturnType<typeof getClientReviews>>;
}) {
  return (
    <>
      {reviews.length ? (
        <ul className={styles.list}>
          {reviews.map((review) => {
            const status = review.published ? 'published' : review.status;
            return (
              <li key={review.id}>
                <div
                  className={`${styles.recordHeader} ${styles.reviewHeader}`}
                >
                  <div>
                    {review.requestId !== null && (
                      <Link
                        className="text-button"
                        href={accountRequestHref(review.requestId)}
                      >
                        <span className="inline-meta">
                          {review.requestTopic && (
                            <span>{review.requestTopic}</span>
                          )}
                          <span>Заявка № {review.requestId}</span>
                        </span>
                      </Link>
                    )}
                    <time
                      className="caption"
                      dateTime={review.createdAt.toISOString()}
                    >
                      {date.format(review.createdAt)}
                    </time>
                  </div>
                  <span
                    className={styles.badge}
                    data-status={status === 'new' ? 'pending' : status}
                  >
                    {reviewStatus[status]}
                  </span>
                </div>
                <p className={styles.reviewText}>{review.text}</p>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className={`${styles.empty} ${styles.emptyWithIcon}`}>
          <MessageSquare size={20} aria-hidden="true" />
          <div>
            <h2>Отзывов пока нет</h2>
            <p>После завершения работ вы сможете оставить отзыв в заявке.</p>
            <Link className="text-button" href={accountSections.requests.href}>
              К заявкам
            </Link>
          </div>
        </div>
      )}
      {reviews.length > 0 && (
        <p className={`caption ${styles.panelBody} ${styles.reviewNotice}`}>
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
