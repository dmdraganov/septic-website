import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { FieldSkeleton } from '@/shared/presentation/components/DataSkeleton';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getClientEquipment } from '@/modules/service-account/infra/client-account.queries';
import { RepeatRequestForm } from '@/modules/service-account/presentation/account/RepeatRequestForm';
import { accountSections } from '@/shared/presentation/data/account-sections';
import { requireAccountUser } from '@/app/(site)/account/account-session';
import styles from '@/app/(site)/account/account-shell.module.css';

const title = 'Вызвать специалиста';

export async function AccountService({
  searchParams,
}: {
  searchParams: Promise<{ equipment?: string | string[] }>;
}) {
  const { equipment: selectedId } = await searchParams;
  const equipmentId =
    typeof selectedId === 'string' && /^[1-9]\d*$/.test(selectedId)
      ? selectedId
      : selectedId === undefined
        ? undefined
        : '';
  const returnTo =
    equipmentId !== undefined
      ? `/account/service?equipment=${equipmentId}`
      : '/account/service';
  const user = await requireAccountUser(returnTo);
  const equipmentPromise = getClientEquipment(user.id);

  return (
    <div className={styles.subpage}>
      <Link
        className={`text-button ${styles.back}`}
        href={accountSections.equipment.href}
      >
        <ArrowLeft size={20} aria-hidden="true" />К оборудованию
      </Link>
      <section
        className={styles.formPanel}
        aria-labelledby="service-form-title"
      >
        <h1 id="service-form-title">{title}</h1>
        <AsyncRegion
          value={equipmentPromise}
          label="Загружаем оборудование…"
          resetKey={returnTo}
          fallback={
            <div className="data-skeleton-lines">
              {['Оборудование', 'Имя', 'Телефон', 'Комментарий'].map(
                (label) => (
                  <FieldSkeleton label={label} key={label} />
                )
              )}
            </div>
          }
        >
          {(equipment) => {
            const selected =
              equipmentId === undefined
                ? equipment[0]
                : equipment.find(({ id }) => id.toString() === equipmentId);
            return (
              <>
                {selected ? (
                  <RepeatRequestForm
                    key={returnTo}
                    equipment={equipment}
                    selected={selected}
                    userId={user.id}
                    returnTo={returnTo}
                    name={user.name}
                    phone={user.phone}
                  />
                ) : equipment.length ? (
                  <>
                    <p>
                      Оборудование по этой ссылке недоступно. Выберите объект
                      для визита.
                    </p>
                    <ul className={styles.equipmentChoices}>
                      {equipment.map((item) => (
                        <li key={item.id}>
                          <Link
                            className="text-button"
                            href={`/account/service?equipment=${item.id}`}
                          >
                            {item.name}, {item.locality}, {item.address}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <>
                    <p className="muted">
                      {equipmentId === undefined
                        ? 'В кабинете пока нет оборудования.'
                        : 'Оборудование по этой ссылке недоступно.'}{' '}
                      Свяжитесь с нами, чтобы обсудить обслуживание вашего
                      септика.
                    </p>
                    <Link className="button" href="/contacts">
                      Связаться с нами
                    </Link>
                  </>
                )}
              </>
            );
          }}
        </AsyncRegion>
      </section>
    </div>
  );
}
