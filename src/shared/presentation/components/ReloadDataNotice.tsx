'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

export function ReloadDataNotice({
  message,
  retryLabel = 'Повторить загрузку',
}: {
  message: string;
  retryLabel?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div>
      <p role="status">{pending ? 'Загружаем…' : message}</p>
      <button
        className="text-button"
        type="button"
        disabled={pending}
        onClick={() => start(() => router.refresh())}
      >
        {retryLabel}
      </button>
    </div>
  );
}
