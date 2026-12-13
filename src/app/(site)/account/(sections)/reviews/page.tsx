import { AccountReviews } from '@/modules/service-account/presentation/account/AccountReviews';
import { accountSections } from '@/shared/presentation/data/account-sections';
import type { Metadata } from 'next';
import { AccountSection } from '../../AccountSection';
import { requireAccountUser } from '../../account-session';

const { href, title } = accountSections.reviews;

export const metadata: Metadata = { title };

export default async function AccountReviewsPage() {
  const user = await requireAccountUser(href);

  return (
    <AccountSection title={title}>
      <AccountReviews userId={user.id} />
    </AccountSection>
  );
}
