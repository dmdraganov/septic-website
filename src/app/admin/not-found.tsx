import Link from 'next/link';
import { getSessionUser } from '@/modules/auth/presentation/http-session';
import { OfficeMissingLink } from '@/modules/service-account/presentation/office/OfficeMissingLink';

export default async function OfficeNotFound() {
  const user = await getSessionUser();
  const staff = user?.role.name === 'admin' || user?.role.name === 'manager';
  return (
    <section className="office-panel office-route-state">
      <h1>Раздел или запись недоступны</h1>
      <p>
        Проверьте адрес. Возможно, запись перемещена или для неё нужны другие
        права.
      </p>
      <div className="action-row">
        {staff ? (
          <OfficeMissingLink admin={user.role.name === 'admin'} />
        ) : (
          <Link className="action-button" href="/account">
            В личный кабинет
          </Link>
        )}
      </div>
    </section>
  );
}
