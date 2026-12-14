import { AccountRequests } from '@/modules/service-account/presentation/account/AccountRequests';
import { accountSections } from '@/shared/presentation/data/account-sections';
import type { Metadata } from 'next';
import { AccountSection } from '../../AccountSection';
import { requireAccountUser } from '../../account-session';

const { href, title } = accountSections.requests;

export const metadata: Metadata = { title };

export default async function AccountRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string | string[];
    request?: string | string[];
  }>;
}) {
  const [user, search] = await Promise.all([
    requireAccountUser(href),
    searchParams,
  ]);
  const firstRequest = [search.request]
    .flat()
    .find((id) => typeof id === 'string' && /^[1-9]\d{0,9}$/.test(id));
  const requestId = firstRequest ? Number(firstRequest) : undefined;
  const filter =
    search.status === 'active' || search.status === 'closed'
      ? search.status
      : 'all';

  return (
    <AccountSection title={title} showNewRequest>
      <AccountRequests userId={user.id} filter={filter} requestId={requestId} />
    </AccountSection>
  );
}
