'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown } from 'lucide-react';

export function PageSizeSelect({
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
    <label className="pagination-size">
      На странице
      <span className="pagination-size-control">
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
        <ChevronDown size={20} aria-hidden />
      </span>
    </label>
  );
}
