import Link from 'next/link';
import { ClipboardList } from 'lucide-react';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { ReloadDataNotice } from '@/shared/presentation/components/ReloadDataNotice';
import { isClosedRequest } from '@/modules/requests/domain/request-status';
import {
  accountRequestHref,
  accountSections,
} from '@/shared/presentation/data/account-sections';
import {
  getClientRequestHistory,
  getClientRequests,
} from '../../infra/client-account.queries';
import {
  accountDate,
  isReviewable,
  moscowDateTime,
  requestStatusLabels,
  type ClientRequestFilter,
} from '../../domain/service-account';
import { AccountListSkeleton } from './AccountListSkeleton';
import { AccountRequestDetails } from './AccountRequestDetails';
import { AccountRequestList } from './AccountRequestList';
import styles from './service-dashboard.module.css';

const filters = {
  all: 'Все',
  active: 'Активные',
  closed: 'Закрытые',
} as const;

const requestGroups = [
  { closed: false, id: 'active-requests', title: 'Активные заявки' },
  { closed: true, id: 'closed-requests', title: 'Закрытые заявки' },
] as const;

const emptyTitles = {
  all: 'Заявок пока нет',
  active: 'Нет активных заявок',
  closed: 'Нет закрытых заявок',
} as const;

type Request = Awaited<ReturnType<typeof getClientRequests>>[number];
type History = Awaited<ReturnType<typeof getClientRequestHistory>>;

export function AccountRequests({
  userId,
  filter,
  requestId,
}: {
  userId: number;
  filter: ClientRequestFilter;
  requestId?: number;
}) {
  const href = accountSections.requests.href;
  return (
    <div className={styles.panel}>
      <nav className={styles.requestFilters} aria-label="Статус заявки">
        {Object.entries(filters).map(([value, label]) => (
          <Link
            key={value}
            href={value === 'all' ? href : `${href}?status=${value}`}
            aria-current={filter === value ? 'page' : undefined}
            scroll={false}
          >
            {label}
          </Link>
        ))}
      </nav>
      <AsyncRegion
        value={Promise.all([
          getClientRequests(userId, filter),
          getClientRequestHistory(userId, filter),
        ])}
        label="Загружаем заявки…"
        errorOperation="account.load_requests"
        fallback={<AccountListSkeleton />}
        errorFallback={
          <div className={styles.panelBody}>
            <ReloadDataNotice message="Не удалось загрузить заявки." />
          </div>
        }
      >
        {([requests, history]) => {
          const groups = Map.groupBy(requests, ({ status }) =>
            isClosedRequest(status)
          );
          const historyByRequest = Map.groupBy(
            history,
            ({ requestId }) => requestId
          );
          const showGroups = groups.size > 1;
          return (
            <>
              {requestId && !requests.some(({ id }) => id === requestId) && (
                <p className={styles.missingRequest}>
                  Заявка не найдена в выбранном списке.{' '}
                  {filter !== 'all' && (
                    <Link href={accountRequestHref(requestId)}>
                      Найти среди всех заявок
                    </Link>
                  )}
                </p>
              )}
              {requests.length ? (
                <AccountRequestList requestId={requestId}>
                  {requestGroups.map(({ closed, id, title }) => {
                    const group = groups.get(closed);
                    if (!group?.length) return null;
                    const list = (
                      <ul key={id} className={styles.list}>
                        {group.map((item) => (
                          <RequestRow
                            key={item.id}
                            item={item}
                            history={historyByRequest.get(item.id) ?? []}
                            grouped={showGroups}
                          />
                        ))}
                      </ul>
                    );
                    if (!showGroups) return list;
                    return (
                      <section
                        key={id}
                        className={styles.requestGroup}
                        aria-labelledby={id}
                      >
                        <h2 id={id}>{title}</h2>
                        {list}
                      </section>
                    );
                  })}
                </AccountRequestList>
              ) : (
                <div className={`${styles.empty} ${styles.emptyWithIcon}`}>
                  <ClipboardList size={20} aria-hidden="true" />
                  <div>
                    <h2>{emptyTitles[filter]}</h2>
                    {filter === 'all' ? (
                      <p>
                        Здесь появятся заявки, отправленные после входа или
                        привязанные сотрудником.
                      </p>
                    ) : (
                      <Link className="text-button" href={href}>
                        Все заявки
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </>
          );
        }}
      </AsyncRegion>
    </div>
  );
}

function RequestRow({
  item,
  history,
  grouped,
}: {
  item: Request;
  history: History;
  grouped: boolean;
}) {
  const closed = isClosedRequest(item.status);
  const resultDate = item.performedOn ?? item.closedAt;
  const resultLabel = item.status === 'completed' ? 'Итог' : 'Причина закрытия';
  const Heading = grouped ? 'h3' : 'h2';
  const HistoryHeading = grouped ? 'h4' : 'h3';

  return (
    <li
      id={`request-${item.id}`}
      tabIndex={-1}
      aria-labelledby={`request-title-${item.id} request-meta-${item.id}`}
      className={styles.requestRow}
    >
      <div className={styles.recordHeader}>
        <div>
          <Heading
            id={`request-title-${item.id}`}
            className={styles.recordTitle}
          >
            {item.topic}
          </Heading>
          <p id={`request-meta-${item.id}`} className={styles.recordMeta}>
            № {item.id} от{' '}
            <time dateTime={item.createdAt.toISOString()}>
              {accountDate.format(item.createdAt)}
            </time>
          </p>
          {(item.locality || item.model) && (
            <p className={styles.recordMeta}>
              <span className="inline-meta">
                {item.locality && <span>{item.locality}</span>}
                {item.model && <span>{item.model}</span>}
              </span>
            </p>
          )}
        </div>
        <span className={styles.badge} data-status={item.status}>
          {requestStatusLabels[item.status]}
        </span>
      </div>
      {closed && resultDate && (
        <p className="caption">
          {item.performedOn ? 'Дата выполнения: ' : 'Дата закрытия: '}
          <time
            dateTime={
              typeof resultDate === 'string'
                ? resultDate
                : resultDate.toISOString()
            }
          >
            {accountDate.format(new Date(resultDate))}
          </time>
        </p>
      )}
      {item.outcome && (
        <p className={styles.requestOutcome}>
          <strong>{resultLabel}:</strong> {item.outcome}
        </p>
      )}
      <AccountRequestDetails requestId={item.id}>
        <dl className={styles.requestFields}>
          {item.locality && (
            <div>
              <dt>Участок</dt>
              <dd>{item.locality}</dd>
            </div>
          )}
          {item.address && (
            <div>
              <dt>Адрес</dt>
              <dd>{item.address}</dd>
            </div>
          )}
          {item.model && (
            <div>
              <dt>Модель</dt>
              <dd>{item.model}</dd>
            </div>
          )}
          <div>
            <dt>Телефон для связи</dt>
            <dd>{item.phone}</dd>
          </div>
          {item.text && (
            <div className={styles.requestComment}>
              <dt>Комментарий к заявке</dt>
              <dd>{item.text}</dd>
            </div>
          )}
        </dl>
        {history.length > 0 && (
          <div className={styles.requestHistory}>
            <HistoryHeading className={styles.historyTitle}>
              История статусов
            </HistoryHeading>
            <ol className={styles.timeline}>
              {history.map((entry) => (
                <li key={entry.id}>
                  <time dateTime={entry.changedAt.toISOString()}>
                    {moscowDateTime.format(entry.changedAt)} (мск)
                  </time>
                  <p>{requestStatusLabels[entry.status]}</p>
                </li>
              ))}
            </ol>
          </div>
        )}
      </AccountRequestDetails>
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
}
