import Link from 'next/link';
import { AccountRequests } from '@/modules/service-account/presentation/ServiceDashboard';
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
      <Link href="/account/requests/claim" className="arrow-link">
        Привязать заявку по коду
      </Link>
      <AccountRequests userId={user.id} />
    </AccountSection>
  );
}
