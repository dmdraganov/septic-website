import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { getSessionUser } from '@/modules/auth/presentation/http-session';
import {
  accountOfficeLink,
  canShowOfficeLink,
} from '@/shared/presentation/data/account-sections';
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
  const user = await getSessionUser();
  const profile = user
    ? {
        name: user.name,
        surname: user.surname,
        avatarPath: user.avatarPath,
      }
    : null;

  return (
    <div className={`container ${styles.shell}`}>
      <AccountNavigation profile={profile} />
      <div className={styles.content}>{children}</div>
      {canShowOfficeLink(user?.role.name) && (
        <Link href={accountOfficeLink.href} className={styles.officeLink}>
          {accountOfficeLink.label}
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
