import type { Metadata } from 'next';
import { AccountService } from '@/modules/service-account/presentation/account/AccountService';
import { requireAccountUser } from '../account-session';

export const metadata: Metadata = { title: 'Вызвать специалиста' };
export default async function RepeatRequestPage({
  searchParams,
}: {
  searchParams: Promise<{ equipment?: string | string[] }>;
}) {
  const { equipment: selectedId } = await searchParams;
  const equipmentId =
    typeof selectedId === 'string' && /^[1-9]\d*$/.test(selectedId)
      ? selectedId
      : selectedId === undefined
        ? undefined
        : '';
  const returnTo =
    equipmentId !== undefined
      ? `/account/service?equipment=${equipmentId}`
      : '/account/service';
  const user = await requireAccountUser(returnTo);
  return (
    <AccountService user={user} equipmentId={equipmentId} returnTo={returnTo} />
  );
}
