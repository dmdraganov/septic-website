'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

export function ReloadSection({
  id,
  message,
}: {
  id: string;
  message: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div className="section container" id={id}>
      <p role="status">{pending ? 'Загружаем…' : message}</p>
      <button
        className="text-button"
        type="button"
        disabled={pending}
        onClick={() => startTransition(() => router.refresh())}
      >
        Повторить загрузку
      </button>
    </div>
  );
}
