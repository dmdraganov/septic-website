import { Suspense } from 'react';
import { SkeletonStatus } from '@/shared/presentation/components/Skeleton';
import { AccountListSkeleton } from './AccountListSkeleton';
import Link from 'next/link';
import { CalendarClock, ChevronDown, ClipboardList } from 'lucide-react';
import { RequestButton } from '@/modules/requests/presentation/ui/components/RequestButton';
import { accountSections } from '@/shared/presentation/data/account-sections';
import {
  getClientRequestHistory,
  getClientRequests,
} from '../../infra/client-account.queries';
import {
  isReviewable,
  moscowDateTime,
  requestStatusLabels,
} from '../../domain/service-account';
import styles from './service-dashboard.module.css';
import { date, localDate } from './AccountEquipment';

export function AccountRequests({ userId }: { userId: number }) {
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
        <AccountRequestsData userId={userId} />
      </Suspense>
    </div>
  );
}
async function AccountRequestsData({ userId }: { userId: number }) {
  const [requests, history] = await Promise.all([
    getClientRequests(userId),
    getClientRequestHistory(userId),
  ]);
  const historyByRequest = Map.groupBy(history, (item) => item.requestId);
  return (
    <>
      {requests.length ? (
        <ul className={styles.list}>
          {requests.map((item) => {
            const history = historyByRequest.get(item.id) ?? [];
            return (
              <li id={`request-${item.id}`} tabIndex={-1} key={item.id}>
                <div className={styles.row}>
                  <div className={styles.rowContent}>
                    <p className="caption">
                      № {item.id} от{' '}
                      <time dateTime={item.createdAt.toISOString()}>
                        {date.format(item.createdAt)}
                      </time>
                    </p>
                    <h2>{item.topic}</h2>
                  </div>
                  <span className={styles.badge} data-status={item.status}>
                    {requestStatusLabels[item.status]}
                  </span>
                </div>
                {item.status === 'completed' && item.outcome && (
                  <p>{item.outcome}</p>
                )}
                {item.scheduledAt &&
                  (item.status === 'scheduled' ||
                    item.status === 'in_progress') && (
                    <p className={styles.location}>
                      <CalendarClock size={20} aria-hidden="true" />
                      <span>
                        Визит{' '}
                        <time dateTime={item.scheduledAt.toISOString()}>
                          {moscowDateTime.format(item.scheduledAt)}
                        </time>{' '}
                        (мск)
                      </span>
                    </p>
                  )}
                {item.performedOn && (
                  <p className={styles.location}>
                    <CalendarClock size={20} aria-hidden="true" />
                    <span>
                      Работы выполнены{' '}
                      <time dateTime={item.performedOn}>
                        {localDate(item.performedOn)}
                      </time>
                    </span>
                  </p>
                )}
                {history.length > 1 && (
                  <details className={styles.details}>
                    <summary>
                      <ChevronDown size={20} aria-hidden="true" />
                      История изменений
                    </summary>
                    <ol className={styles.timeline}>
                      {history.map((entry) => (
                        <li key={entry.id}>
                          <time dateTime={entry.changedAt.toISOString()}>
                            {moscowDateTime.format(entry.changedAt)} (мск)
                          </time>
                          <p>{requestStatusLabels[entry.status]}</p>
                          {entry.scheduledAt &&
                            entry.status === 'scheduled' && (
                              <p className="caption">
                                Визит{' '}
                                <time
                                  dateTime={entry.scheduledAt.toISOString()}
                                >
                                  {moscowDateTime.format(entry.scheduledAt)}
                                </time>{' '}
                                (мск)
                              </p>
                            )}
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
                {isReviewable(item.status) &&
                  (item.reviewId ? (
                    <p className={`caption ${styles.rowNote}`}>
                      Отзыв по заявке отправлен.
                    </p>
                  ) : (
                    <Link
                      className="text-button"
                      href={`${accountSections.reviews.href}/${item.id}`}
                      aria-label={`Оставить отзыв по заявке № ${item.id}`}
                    >
                      Оставить отзыв
                    </Link>
                  ))}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className={styles.empty}>
          <ClipboardList size={24} aria-hidden="true" />
          <div>
            <h2>Обращений пока нет</h2>
            <p>Здесь появятся заявки, отправленные после входа в аккаунт.</p>
            <RequestButton className="text-button" arrow={false}>
              Создать заявку
            </RequestButton>
          </div>
        </div>
      )}
    </>
  );
}
