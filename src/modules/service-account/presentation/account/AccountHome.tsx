import Link from 'next/link';
import { LifeBuoy } from 'lucide-react';
import { RequestButton } from '@/modules/requests/presentation/ui/components/RequestButton';
import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import { AccountRequestSummary } from './AccountRequestSummary';
import styles from './account-home.module.css';

export function AccountHome({
  userId,
  roleChanged,
  affectedAssignments,
}: {
  userId: number;
  roleChanged: boolean;
  affectedAssignments?: number;
}) {
  return (
    <div className={styles.overview}>
      {roleChanged && (
        <p className="action-message" role="status">
          Ваша роль изменена на «Клиент». Рабочая панель закрыта. Личный кабинет
          доступен.
          {affectedAssignments !== undefined &&
            ` Возвращено в общую очередь заявок: ${affectedAssignments}.`}
        </p>
      )}
      <section aria-label="Сводка по заявкам">
        <AccountRequestSummary userId={userId} />
      </section>
      <section className={styles.help} aria-labelledby="account-help-title">
        <h2 id="account-help-title">
          <LifeBuoy size={18} aria-hidden="true" />
          Помощь с септиком
        </h2>
        <div className={styles.helpLinks}>
          <RequestButton
            className="text-button"
            arrow={false}
            topicCode={REQUEST_TOPICS.maintenance}
          >
            Заказать обслуживание
          </RequestButton>
          <Link className="text-button" href="/contacts">
            Связаться с нами
          </Link>
        </div>
      </section>
    </div>
  );
}
