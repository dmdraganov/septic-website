import type { Metadata } from 'next';
import { PasswordRecoveryForm } from '@/modules/auth/presentation/widgets/PasswordRecoveryForm';
import { getAuthReturnTo } from '@/modules/auth/presentation/return-to';

export const metadata: Metadata = { title: 'Восстановление пароля' };

export default async function PasswordRecoveryPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  const { returnTo } = await searchParams;
  return <PasswordRecoveryForm returnTo={getAuthReturnTo(returnTo)} />;
}
