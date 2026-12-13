'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { operations, management } from './data/sections';

export function OfficeMissingLink({ admin }: { admin: boolean }) {
  const pathname = usePathname();
  const allowed = admin ? [...operations, ...management] : operations;
  const section =
    allowed.find(
      ({ href }) => href !== '/admin' && pathname.startsWith(href + '/')
    ) ?? operations[0];
  return (
    <Link className="action-button" href={section.href}>
      К разделу «{section.label}»
    </Link>
  );
}
