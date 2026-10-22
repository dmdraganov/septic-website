'use client';

import { navigation } from '../../data/navigation';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function NavigationLinks({
  active = false,
  onNavigate,
}: {
  active?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname() ?? '/';
  const isCurrent = (href: string) =>
    href === '/#products'
      ? pathname === '/' || pathname.startsWith('/products/')
      : pathname === href;
  return navigation.map((item) => (
    <Link
      key={item.href}
      href={item.href}
      onNavigate={onNavigate}
      aria-current={active && isCurrent(item.href) ? 'page' : undefined}
    >
      {item.label}
    </Link>
  ));
}
