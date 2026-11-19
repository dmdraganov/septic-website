import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { Skeleton } from '@/shared/presentation/components/Skeleton';
import { LinesSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { Bell } from 'lucide-react';
import {
  getClientReminderPreferences,
  getClientReminders,
} from '../../infra/client-account.queries';
import { reminderMessage } from '../../domain/reminder-message';
import { ReminderSettings } from './ReminderSettings';
import styles from './service-dashboard.module.css';

export function AccountReminders({
  userId,
  emailVerified,
}: {
  userId: number;
  emailVerified: boolean;
}) {
  const remindersPromise = getClientReminders(userId);
  const preferencesPromise = getClientReminderPreferences(userId);

  return (
    <div className={`${styles.panel} ${styles.reminders}`}>
      <div>
        <h2>Последние уведомления</h2>
        <AsyncRegion
          value={remindersPromise}
          label="Загружаем уведомления…"
          fallback={<LinesSkeleton lines={5} />}
        >
          {(reminders) => (
            <>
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
            </>
          )}
        </AsyncRegion>
      </div>
      <AsyncRegion
        value={preferencesPromise}
        label="Загружаем настройки…"
        fallback={
          <div>
            <h2>Способы получения</h2>
            <p>В личном кабинете</p>
            <Skeleton className="h-5 w-5" />
            <p>По электронной почте</p>
            <Skeleton className="h-5 w-5" />
          </div>
        }
      >
        {(preferences) => (
          <ReminderSettings {...preferences} verified={emailVerified} />
        )}
      </AsyncRegion>
    </div>
  );
}
