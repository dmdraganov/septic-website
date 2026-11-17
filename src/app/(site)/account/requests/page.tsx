import { AccountRequests } from '@/modules/service-account/presentation/account/AccountRequests';
import { accountSections } from '@/shared/presentation/data/account-sections';
import type { Metadata } from 'next';
import { AccountSection } from '../AccountSection';
import { requireAccountUser } from '../account-session';

const { href, title } = accountSections.requests;

export const metadata: Metadata = { title };

export default async function AccountRequestsPage() {
  const user = await requireAccountUser(href);

  return (
    <AccountSection title={title}>
      <AccountRequests userId={user.id} />
    </AccountSection>
  );
}
