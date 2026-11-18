import Link from 'next/link';
import { AccountOverview } from '@/modules/auth/presentation/widgets/AccountOverview';
import { accountSections } from '@/shared/presentation/data/account-sections';
import { profileAvatarPath } from '@/shared/domain/media/image';
import type { Metadata } from 'next';
import { AccountSection } from './AccountSection';
import { requireAccountUser } from './account-session';

const { href, title } = accountSections.profile;

export const metadata: Metadata = { title };

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ roleChanged?: string }>;
}) {
  const [user, search] = await Promise.all([
    requireAccountUser(href),
    searchParams,
  ]);

  return (
    <AccountSection title={title} showParent={false}>
      {user.role.name === 'user' && search.roleChanged === '1' && (
        <p className="action-message" role="status">
          Ваша роль изменена на «Клиент». Рабочая панель закрыта. Личный кабинет
          доступен.
        </p>
      )}
      {(user.role.name === 'admin' || user.role.name === 'manager') && (
        <Link href="/admin" className="arrow-link">
          Открыть рабочую панель
        </Link>
      )}
      <AccountOverview
        name={user.name}
        surname={user.surname}
        patronymic={user.patronymic}
        email={user.email}
        phone={user.phone}
        avatarPath={profileAvatarPath(user.avatarPath)}
      />
    </AccountSection>
  );
}
