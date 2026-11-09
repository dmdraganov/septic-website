import { getSessionUser } from '@/modules/auth/presentation/session';
import { authPageHref } from '@/modules/auth/presentation/return-to';
import { AccountOverview } from '@/modules/auth/presentation/widgets/AccountOverview';
import { PageTitle } from '@/shared/presentation/widgets/PageTitle';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

const title = 'Профиль';

export const metadata: Metadata = {
  title,
  robots: { index: false, follow: false },
};

export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) redirect(authPageHref('/login', '/account'));

  return (
    <>
      <PageTitle title={title} />
      <AccountOverview
        name={user.name}
        surname={user.surname}
        patronymic={user.patronymic}
        email={user.email}
        phone={user.phone}
      />
    </>
  );
}
