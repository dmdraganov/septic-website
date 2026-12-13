import type { Metadata } from 'next';
import { AccountHome } from '@/modules/service-account/presentation/account/AccountHome';
import { accountHome } from '@/shared/presentation/data/account-sections';
import { AccountSection } from './AccountSection';
import { requireAccountUser } from './account-session';

export const metadata: Metadata = { title: accountHome.label };

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ roleChanged?: string }>;
}) {
  const [user, search] = await Promise.all([
    requireAccountUser(accountHome.href),
    searchParams,
  ]);

  return (
    <AccountSection title={accountHome.label} showNewRequest>
      <AccountHome
        userId={user.id}
        roleChanged={user.role.name === 'user' && search.roleChanged === '1'}
      />
    </AccountSection>
  );
}
