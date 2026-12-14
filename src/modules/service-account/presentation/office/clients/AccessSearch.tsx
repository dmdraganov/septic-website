'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

const searchId = 'access-search';

export function GrantAccessLink() {
  return (
    <Link
      className="action-button"
      href={`/admin/access?accessRole=all#${searchId}`}
      onClick={(event) => {
        if (
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey
        )
          document.getElementById(searchId)?.focus();
      }}
    >
      Выдать доступ
    </Link>
  );
}

export function AccessSearch({
  initial,
  placeholder,
}: {
  initial?: string;
  placeholder: string;
}) {
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (location.hash === `#${searchId}`) field.current?.focus();
  }, []);
  return (
    <>
      <label htmlFor={searchId}>Поиск аккаунта</label>
      <input
        ref={field}
        id={searchId}
        type="search"
        name="q"
        defaultValue={initial}
        placeholder={placeholder}
        maxLength={100}
        spellCheck={false}
      />
    </>
  );
}
