import type { Metadata } from 'next';
import { AccountOverview } from '@/modules/auth/presentation/widgets/AccountOverview';
import { accountSections } from '@/shared/presentation/data/account-sections';
import { profileAvatarPath } from '@/shared/domain/media/image';
import { AccountSection } from '../../AccountSection';
import { requireAccountUser } from '../../account-session';

const { href, title } = accountSections.profile;

export const metadata: Metadata = { title };

export default async function AccountProfilePage() {
  const user = await requireAccountUser(href);

  return (
    <AccountSection title={title}>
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
