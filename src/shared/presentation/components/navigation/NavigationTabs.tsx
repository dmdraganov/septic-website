import clsx from 'clsx';
import Link from 'next/link';
import type { ReactNode } from 'react';
import styles from './navigation-tabs.module.css';

type NavigationTab = {
  href: string;
  label: ReactNode;
  current?: 'page' | 'location';
};

export function NavigationTabs({
  label,
  items,
  className,
}: {
  label: string;
  items: readonly NavigationTab[];
  className?: string;
}) {
  return (
    <nav
      className={clsx(styles.tabs, styles.navigation, className)}
      aria-label={label}
    >
      {items.map(({ href, label, current }) => (
        <Link
          key={href}
          className={styles.tab}
          href={href}
          aria-current={current}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
