'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';

export function PaginationHeading({
  id,
  href,
  className,
  children,
}: {
  id: string;
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    const heading = ref.current;
    if (!heading) return;
    // History navigation does not set a pagination focus request.
    const requestedHref = heading.dataset.paginationFocus;
    delete heading.dataset.paginationFocus;
    if (requestedHref !== href) return;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [href]);

  return (
    <h2 ref={ref} id={id} tabIndex={-1} className={className}>
      {children}
    </h2>
  );
}
