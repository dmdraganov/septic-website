'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import styles from './office-results.module.css';

export function OfficePageSizeSelect({
  size,
  options,
}: {
  size: string;
  options: readonly { value: string; href: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [requestedSize, setRequestedSize] = useState(size);

  return (
    <label className={styles.pageSize}>
      На странице
      <span className={styles.pageSizeControl}>
        <select
          name="pageSize"
          value={pending ? requestedSize : size}
          aria-busy={pending}
          onChange={(event) => {
            const option = options.find(
              ({ value }) => value === event.currentTarget.value
            );
            if (!option) return;
            setRequestedSize(option.value);
            startTransition(() => router.push(option.href, { scroll: false }));
          }}
        >
          {options.map(({ value }) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <ChevronDown size={16} aria-hidden />
      </span>
    </label>
  );
}
