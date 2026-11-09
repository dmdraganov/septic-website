import type { Metadata } from 'next';
import { LoginForm } from '@/modules/auth/presentation/widgets/LoginForm';
import { getAuthReturnTo } from '@/modules/auth/presentation/return-to';

export const metadata: Metadata = {
  title: 'Вход',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    registered?: string | string[];
    reset?: string | string[];
    updated?: string | string[];
    returnTo?: string | string[];
  }>;
}) {
  const { registered, reset, updated, returnTo } = await searchParams;
  return (
    <LoginForm
      justRegistered={registered === '1'}
      passwordReset={reset === '1'}
      accountUpdated={updated === '1'}
      returnTo={getAuthReturnTo(returnTo)}
    />
  );
}
