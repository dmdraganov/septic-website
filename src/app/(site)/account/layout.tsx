import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { getSessionUser } from '@/modules/auth/presentation/http-session';
import { canShowOfficeLink } from '@/shared/presentation/data/account-sections';
import { AccountNavigation } from './AccountNavigation';
import styles from './account-shell.module.css';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AccountLayout({
  children,
}: {
  children: ReactNode;
}) {
  const role = (await getSessionUser())?.role.name;

  return (
    <div className={`container ${styles.layout}`}>
      <AccountNavigation showOfficeLink={canShowOfficeLink(role)} />
      <div className={styles.content}>{children}</div>
    </div>
  );
}
