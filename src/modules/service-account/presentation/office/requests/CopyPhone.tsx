'use client';

import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

export function CopyPhone({ phone }: { phone: string }) {
  const [message, setMessage] = useState('');
  const copied = message === 'Телефон скопирован';
  return (
    <>
      <button
        className="icon-button"
        type="button"
        aria-label="Скопировать телефон"
        title="Скопировать телефон"
        onBlur={() => setMessage('')}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(phone);
            setMessage('Телефон скопирован');
          } catch {
            setMessage('Не удалось скопировать. Выделите номер вручную.');
          }
        }}
      >
        {copied ? (
          <Check size={18} aria-hidden />
        ) : (
          <Copy size={18} aria-hidden />
        )}
      </button>
      <small role="status" className={copied ? 'sr-only' : undefined}>
        {message}
      </small>
    </>
  );
}
