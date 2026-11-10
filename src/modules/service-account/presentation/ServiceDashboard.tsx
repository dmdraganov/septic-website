import Link from 'next/link';
import {
  Bell,
  CalendarClock,
  ChevronDown,
  ClipboardList,
  MapPin,
  MessageSquare,
  Wrench,
} from 'lucide-react';
import { RequestButton } from '@/modules/requests/presentation/ui/components/RequestButton';
import { accountSections } from '@/shared/presentation/data/account-sections';
import {
  getClientEquipment,
  getClientReminderPreferences,
  getClientReminders,
  getClientRequestHistory,
  getClientRequests,
  getClientReviews,
  getClientServiceRecords,
} from '../infra/client-data';
import {
  isReviewable,
  moscowDateTime,
  requestStatusLabels,
} from '../domain/service-account';
import { reminderMessage } from '../domain/reminder-message';
import { ReminderSettings } from './ReminderSettings';
import styles from './service-dashboard.module.css';

const date = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'long',
  timeZone: 'Europe/Moscow',
});
const reviewStatus = {
  new: 'На модерации',
  accepted: 'Одобрен',
  rejected: 'Отклонён',
} as const;

function localDate(value: string) {
  return date.format(new Date(`${value}T12:00:00+03:00`));
}

export async function AccountEquipment({ userId }: { userId: number }) {
  const [equipment, records] = await Promise.all([
    getClientEquipment(userId),
    getClientServiceRecords(userId),
  ]);
  const recordsByEquipment = Map.groupBy(records, (item) => item.equipmentId);
  return (
    <div className={styles.panel}>
      {equipment.length ? (
        <ul className={styles.list}>
          {equipment.map((item, index) => {
            const records = recordsByEquipment.get(item.id) ?? [];
            return (
              <li key={item.id}>
                <div className={styles.row}>
                  <div className={styles.rowContent}>
                    <h2>{item.name}</h2>
                    <p className={styles.location}>
                      <MapPin size={20} aria-hidden="true" />
                      <span>
                        {item.locality}, {item.address}
                      </span>
                    </p>
                  </div>
                  <Link
                    className="button secondary"
                    href={`/account/service?equipment=${item.id}`}
                    aria-label={`Вызвать специалиста для ${item.name}, ${item.address}`}
                  >
                    Вызвать специалиста
                  </Link>
                </div>
                <dl className={styles.equipmentFacts}>
                  <div>
                    <dt>Дата монтажа</dt>
                    <dd>
                      {item.installedOn ? (
                        <time dateTime={item.installedOn}>
                          {localDate(item.installedOn)}
                        </time>
                      ) : (
                        'Не указана'
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Обслуживание по графику</dt>
                    <dd>
                      {item.nextServiceOn ? (
                        <time dateTime={item.nextServiceOn}>
                          {localDate(item.nextServiceOn)}
                        </time>
                      ) : (
                        'Дата не указана'
                      )}
                    </dd>
                  </div>
                </dl>
                <details
                  id={index === 0 ? 'service-history' : undefined}
                  className={styles.details}
                >
                  <summary>
                    <ChevronDown size={20} aria-hidden="true" />
                    История обслуживания
                  </summary>
                  {records.length ? (
                    <ol className={styles.timeline}>
                      {records.map((record) => (
                        <li key={record.id}>
                          <time dateTime={record.performedOn}>
                            {localDate(record.performedOn)}
                          </time>
                          <p>{record.summary}</p>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="muted">Записей о работах пока нет.</p>
                  )}
                </details>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className={styles.empty} id="service-history">
          <Wrench size={24} aria-hidden="true" />
          <div>
            <h2>Оборудование ещё не добавлено</h2>
            <p>Карточка септика появится после подтверждения покупки.</p>
          </div>
        </div>
      )}
    </div>
  );
}

export async function AccountRequests({ userId }: { userId: number }) {
  const [requests, history] = await Promise.all([
    getClientRequests(userId),
    getClientRequestHistory(userId),
  ]);
  const historyByRequest = Map.groupBy(history, (item) => item.requestId);
  return (
    <div className={styles.panel}>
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
    </div>
  );
}

export async function AccountReviews({ userId }: { userId: number }) {
  const reviews = await getClientReviews(userId);
  return (
    <div className={styles.panel}>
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
              </div>
              <p className={styles.reviewText}>{review.text}</p>
              <Link
                className="text-button"
                href={'/account/reviews/permission/' + review.id}
              >
                Согласие на публикацию
              </Link>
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
    </div>
  );
}

export async function AccountReminders({
  userId,
  emailVerified,
}: {
  userId: number;
  emailVerified: boolean;
}) {
  const [reminders, preferences] = await Promise.all([
    getClientReminders(userId),
    getClientReminderPreferences(userId),
  ]);

  return (
    <div className={`${styles.panel} ${styles.reminders}`}>
      <div>
        <h2>Последние уведомления</h2>
        {reminders.length ? (
          <ul className={styles.list}>
            {reminders.map((item) => (
              <li className={styles.notice} key={item.id}>
                <Bell size={20} aria-hidden="true" />
                <div>
                  <strong>
                    {item.kind === 'service_due'
                      ? 'Обслуживание'
                      : 'Визит специалиста'}
                  </strong>
                  <p>{reminderMessage(item.kind, item.eventAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.rowNote}>Напоминаний пока нет.</p>
        )}
      </div>
      <ReminderSettings {...preferences} verified={emailVerified} />
    </div>
  );
}
