'use client';

import {
  accountHome,
  accountSections,
  getAccountNavigationLinks,
} from '@/shared/presentation/data/account-sections';
import { NavigationTabs } from '@/shared/presentation/components/navigation/NavigationTabs';
import {
  AccountProfileLink,
  type AccountProfileIdentity,
} from '@/modules/service-account/presentation/account/AccountProfileLink';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './account-shell.module.css';

const navigationLabel = 'Разделы личного кабинета';

export function AccountNavigation({
  profile,
}: {
  profile: AccountProfileIdentity | null;
}) {
  const pathname = usePathname();
  const links = [
    {
      href: accountHome.href,
      label: 'Обзор',
      current: pathname === accountHome.href ? ('page' as const) : undefined,
    },
    ...getAccountNavigationLinks(pathname, false),
  ];

  return (
    <>
      <NavigationTabs
        className={styles.mobileNavigation}
        label={navigationLabel}
        items={links}
      />
      <nav className={styles.sidebarNavigation} aria-label={navigationLabel}>
        <ul>
          {links.map(({ href, label, current }) => (
            <li key={href}>
              {profile && href === accountSections.profile.href ? (
                <div className={styles.sidebarProfile}>
                  <AccountProfileLink
                    className={styles.navigationLink}
                    profile={profile}
                    current={current}
                  />
                </div>
              ) : (
                <Link
                  className={styles.navigationLink}
                  href={href}
                  aria-current={current}
                >
                  {label}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
