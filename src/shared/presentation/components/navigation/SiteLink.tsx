'use client';

import Link from 'next/link';
import { createContext, useContext, type ReactNode } from 'react';

const preview = createContext(false);

export function SitePreview({ children }: { children: ReactNode }) {
  return <preview.Provider value>{children}</preview.Provider>;
}

export function SiteLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const external = useContext(preview);
  return (
    <Link
      href={href}
      className={className}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
    >
      {children}
      {external && <span> ↗ на сайт в новой вкладке</span>}
    </Link>
  );
}
