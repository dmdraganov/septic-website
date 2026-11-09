import type { Metadata } from 'next';
import { RegisterForm } from '@/modules/auth/presentation/widgets/RegisterForm';
import { getAuthReturnTo } from '@/modules/auth/presentation/return-to';

export const metadata: Metadata = {
  title: 'Регистрация',
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  const { returnTo } = await searchParams;
  return <RegisterForm returnTo={getAuthReturnTo(returnTo)} />;
}
