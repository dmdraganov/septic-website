'use client';

import { accountSections } from '@/shared/presentation/data/account-sections';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './account-shell.module.css';

export function AccountNavigation() {
  const pathname = usePathname();
  const currentHref =
    pathname === '/account/service'
      ? accountSections.equipment.href
      : pathname.startsWith(`${accountSections.reviews.href}/`)
        ? accountSections.requests.href
        : pathname;

  return (
    <nav className={styles.navigation} aria-label="Разделы личного кабинета">
      <p>Личный кабинет</p>
      <ul>
        {Object.values(accountSections).map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={
                href === pathname
                  ? 'page'
                  : href === currentHref
                    ? 'location'
                    : undefined
              }
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
