'use client';

import Link, { useLinkStatus } from 'next/link';
import type { ComponentProps } from 'react';

export function PaginationLink({
  focusTarget,
  href,
  children,
  ...props
}: Omit<ComponentProps<typeof Link>, 'href'> & {
  focusTarget?: string;
  href: string;
}) {
  return (
    <Link
      {...props}
      href={href}
      prefetch={false}
      scroll={false}
      onNavigate={
        focusTarget
          ? () => {
              const target = document.getElementById(focusTarget);
              if (target) target.dataset.paginationFocus = href;
            }
          : undefined
      }
    >
      {children}
      {focusTarget ? <PendingMarker /> : null}
    </Link>
  );
}

function PendingMarker() {
  const { pending } = useLinkStatus();
  return pending ? <span hidden data-pagination-pending /> : null;
}
