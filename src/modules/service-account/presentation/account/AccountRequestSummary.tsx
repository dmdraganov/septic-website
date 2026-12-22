import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { ReloadDataNotice } from '@/shared/presentation/components/ReloadDataNotice';
import { Skeleton } from '@/shared/presentation/components/Skeleton';
import {
  accountRequestHref,
  accountSections,
} from '@/shared/presentation/data/account-sections';
import {
  isClosedRequest,
  REQUEST_STATUSES,
} from '@/modules/requests/domain/request-status';
import {
  getClientRequestSummary,
  getClientReviewOpportunity,
} from '../../infra/client-account.queries';
import { accountDate, requestStatusLabels } from '../../domain/service-account';
import { AccountReviewPrompt } from './AccountReviewPrompt';
import dashboardStyles from './service-dashboard.module.css';
import styles from './account-request-summary.module.css';

const allRequestsLink = (
  <Link className="text-button" href={accountSections.requests.href}>
    Все заявки
  </Link>
);

export function AccountRequestSummary({ userId }: { userId: number }) {
  return (
    <div className={styles.summary}>
      <AsyncRegion
        value={Promise.all([
          getClientRequestSummary(userId),
          getClientReviewOpportunity(userId),
        ])}
        label="Загружаем заявки…"
        errorOperation="account.load_request_summary"
        fallback={
          <div className={`${dashboardStyles.panel} ${styles.loading}`}>
            <Skeleton className="h-6 w-[min(100%,12rem)]" />
            <Skeleton className="h-5 w-[min(100%,16rem)]" />
            <Skeleton className="h-4 w-[min(100%,10rem)]" />
          </div>
        }
        errorFallback={
          <div
            className={`${dashboardStyles.panel} ${dashboardStyles.panelBody}`}
          >
            <ReloadDataNotice message="Не удалось загрузить заявки." />
          </div>
        }
      >
        {([requests, reviewOpportunity]) => {
          const first = requests[0];
          const active = first && !isClosedRequest(first.status);
          const visibleRequests = active
            ? requests.filter(({ status }) => !isClosedRequest(status))
            : requests.slice(0, 1);
          return (
            <>
              <div className={dashboardStyles.panel}>
                {first ? (
                  <>
                    <div className={styles.heading}>
                      <h2 className={dashboardStyles.sectionTitle}>
                        {active
                          ? 'Активные заявки'
                          : 'Последняя закрытая заявка'}
                        {active && (
                          <span className={styles.count}>
                            {first.groupCount}
                          </span>
                        )}
                      </h2>
                      {allRequestsLink}
                    </div>
                    <ul className={styles.requests}>
                      {visibleRequests.map((request) => (
                        <li key={request.id} className={styles.request}>
                          <Link
                            className={styles.requestLink}
                            href={accountRequestHref(request.id)}
                          >
                            <div className={dashboardStyles.recordHeader}>
                              <div>
                                <h3 className={dashboardStyles.recordTitle}>
                                  {request.topic}
                                </h3>
                                <p className={dashboardStyles.recordMeta}>
                                  <span className="inline-meta">
                                    <span>
                                      № {request.id} от{' '}
                                      <time
                                        dateTime={request.createdAt.toISOString()}
                                      >
                                        {accountDate.format(request.createdAt)}
                                      </time>
                                    </span>
                                    {request.locality && (
                                      <span>{request.locality}</span>
                                    )}
                                  </span>
                                </p>
                              </div>
                              <span
                                className={dashboardStyles.badge}
                                data-status={request.status}
                              >
                                {requestStatusLabels[request.status]}
                              </span>
                            </div>
                            <ChevronRight size={18} aria-hidden="true" />
                            {request.status === REQUEST_STATUSES.new && (
                              <p className={styles.nextStep}>
                                Мы свяжемся с вами по телефону.
                              </p>
                            )}
                            {request.outcome && (
                              <p className={styles.nextStep}>
                                {request.status === REQUEST_STATUSES.completed
                                  ? 'Посмотреть итог заявки'
                                  : 'Посмотреть причину закрытия'}
                              </p>
                            )}
                          </Link>
                          {request.outcome && (
                            <p className={styles.outcome}>{request.outcome}</p>
                          )}
                        </li>
                      ))}
                    </ul>
                    <div className={styles.requestsFooter}>
                      {allRequestsLink}
                    </div>
                  </>
                ) : (
                  <div className={dashboardStyles.empty}>
                    <h2>Заявок пока нет</h2>
                    <p>
                      Оставьте заявку на подбор, монтаж или обслуживание
                      септика. Здесь можно будет следить за её статусом.
                    </p>
                  </div>
                )}
              </div>
              {reviewOpportunity && (
                <AccountReviewPrompt {...reviewOpportunity} />
              )}
            </>
          );
        }}
      </AsyncRegion>
    </div>
  );
}
