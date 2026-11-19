import type { ReactNode } from 'react';
import clsx from 'clsx';

export function Skeleton({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={clsx(
        'block max-w-full rounded-(--radius-control) bg-[var(--skeleton-fill,var(--surface-muted))]',
        className
      )}
    />
  );
}

export function SkeletonStatus({ children }: { children: ReactNode }) {
  return (
    <p className="sr-only" role="status">
      {children}
    </p>
  );
}
