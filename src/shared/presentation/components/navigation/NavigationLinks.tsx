'use client';

import { catalogLabel, navigation } from '../../data/navigation';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function NavigationLinks({
  active = false,
  onNavigate,
  catalogHref,
}: {
  active?: boolean;
  onNavigate?: () => void;
  catalogHref: string;
}) {
  const pathname = usePathname() ?? '/';
  const isCurrent = (href: string) =>
    href === catalogHref
      ? pathname === '/products' || pathname.startsWith('/products/')
      : pathname === href;
  return [{ label: catalogLabel, href: catalogHref }, ...navigation].map(
    (item) => (
      <Link
        key={item.href}
        href={item.href}
        onNavigate={onNavigate}
        aria-current={active && isCurrent(item.href) ? 'page' : undefined}
      >
        {item.label}
      </Link>
    )
  );
}
