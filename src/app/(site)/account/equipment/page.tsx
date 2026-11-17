import { AccountEquipment } from '@/modules/service-account/presentation/account/AccountEquipment';
import { accountSections } from '@/shared/presentation/data/account-sections';
import type { Metadata } from 'next';
import { AccountSection } from '../AccountSection';
import { requireAccountUser } from '../account-session';

const { href, title } = accountSections.equipment;

export const metadata: Metadata = { title };

export default async function AccountEquipmentPage() {
  const user = await requireAccountUser(href);

  return (
    <AccountSection title={title}>
      <AccountEquipment userId={user.id} />
    </AccountSection>
  );
}
