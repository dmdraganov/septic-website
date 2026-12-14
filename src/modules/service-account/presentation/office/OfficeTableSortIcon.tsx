'use client';

import { LoaderCircle } from 'lucide-react';
import { useLinkStatus } from 'next/link';
import type { ReactNode } from 'react';

export function OfficeTableSortIcon({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();

  return (
    <>
      {pending ? (
        <LoaderCircle
          size={15}
          className="motion-safe:animate-spin"
          aria-hidden
        />
      ) : (
        children
      )}
      <span className="sr-only" role="status">
        {pending ? 'Сортируем…' : null}
      </span>
    </>
  );
}
