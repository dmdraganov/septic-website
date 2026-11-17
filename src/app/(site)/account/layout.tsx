import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AccountNavigation } from './AccountNavigation';
import styles from './account-shell.module.css';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`container ${styles.layout}`}>
      <AccountNavigation />
      <div className={styles.content}>{children}</div>
    </div>
  );
}
