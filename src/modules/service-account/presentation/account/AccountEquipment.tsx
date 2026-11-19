import { Suspense } from 'react';
import { SkeletonStatus } from '@/shared/presentation/components/Skeleton';
import { AccountListSkeleton } from './AccountListSkeleton';
import Link from 'next/link';
import { ChevronDown, MapPin, Wrench } from 'lucide-react';
import {
  getClientEquipment,
  getClientServiceRecords,
} from '../../infra/client-account.queries';
import styles from './service-dashboard.module.css';

export const date = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'long',
  timeZone: 'Europe/Moscow',
});

export function localDate(value: string) {
  return date.format(new Date(`${value}T12:00:00+03:00`));
}

export function AccountEquipment({ userId }: { userId: number }) {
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
        <AccountEquipmentData userId={userId} />
      </Suspense>
    </div>
  );
}
async function AccountEquipmentData({ userId }: { userId: number }) {
  const [equipment, records] = await Promise.all([
    getClientEquipment(userId),
    getClientServiceRecords(userId),
  ]);
  const recordsByEquipment = Map.groupBy(records, (item) => item.equipmentId);
  return (
    <>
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
    </>
  );
}
