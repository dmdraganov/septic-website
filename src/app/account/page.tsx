import Link from 'next/link';
import { AccountOverview } from '@/modules/auth/presentation/widgets/AccountOverview';
import { accountSections } from '@/shared/presentation/data/account-sections';
import { profileAvatarPath } from '@/shared/domain/media/image';
import type { Metadata } from 'next';
import { AccountSection } from './AccountSection';
import { requireAccountUser } from './account-session';

const { href, title } = accountSections.profile;

export const metadata: Metadata = { title };

export default async function AccountPage() {
  const user = await requireAccountUser(href);

  return (
    <AccountSection title={title} showParent={false}>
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
