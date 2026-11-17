import { AccountReminders } from '@/modules/service-account/presentation/account/AccountReminders';
import { accountSections } from '@/shared/presentation/data/account-sections';
import type { Metadata } from 'next';
import { AccountSection } from '../AccountSection';
import { requireAccountUser } from '../account-session';

const { href, title } = accountSections.reminders;

export const metadata: Metadata = { title };

export default async function AccountRemindersPage() {
  const user = await requireAccountUser(href);

  return (
    <AccountSection
      title={title}
      intro="О согласованных визитах и плановом обслуживании."
    >
      <AccountReminders
        userId={user.id}
        emailVerified={Boolean(user.emailVerifiedAt)}
      />
    </AccountSection>
  );
}
