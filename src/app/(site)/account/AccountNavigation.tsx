'use client';

import { getAccountNavigationLinks } from '@/shared/presentation/data/account-sections';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './account-shell.module.css';

export function AccountNavigation({
  showOfficeLink,
}: {
  showOfficeLink: boolean;
}) {
  const pathname = usePathname();
  const links = getAccountNavigationLinks(pathname, showOfficeLink);

  return (
    <nav className={styles.navigation} aria-label="Разделы личного кабинета">
      <p>Личный кабинет</p>
      <ul>
        {links.map(({ href, label, current }) => (
          <li key={href}>
            <Link href={href} aria-current={current}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
