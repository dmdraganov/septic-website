import { Bell } from 'lucide-react';
import {
  getClientReminderPreferences,
  getClientReminders,
} from '../../infra/client-account.queries';
import { reminderMessage } from '../../domain/reminder-message';
import { ReminderSettings } from './ReminderSettings';
import styles from './service-dashboard.module.css';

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
