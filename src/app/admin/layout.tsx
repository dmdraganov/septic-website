import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { getSessionUser } from '@/modules/auth/presentation/http-session';
import { isSessionStoreUnavailable } from '@/modules/auth/domain/auth-error';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { OfficeNav } from '@/modules/service-account/presentation/office/OfficeNav';
import { ActionFormGroup } from '@/shared/presentation/components/forms/ActionForm';
import '@/modules/service-account/presentation/office/styles/index.css';

export const metadata: Metadata = {
  title: 'Рабочая панель',
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getSessionUser().catch((error: unknown) => {
    if (!isSessionStoreUnavailable(error)) throw error;
    logUnexpectedError('office.read_session', error);
    return null;
  });
  const role = user?.role.name;
  if (!user || (role !== 'admin' && role !== 'manager')) return children;

  return (
    <OfficeNav name={user.name ?? user.email} admin={role === 'admin'}>
      <ActionFormGroup watchHistory>{children}</ActionFormGroup>
    </OfficeNav>
  );
}
