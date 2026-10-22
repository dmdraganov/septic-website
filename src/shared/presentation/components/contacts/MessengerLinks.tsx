'use client';

import { phone } from '../../data/contacts';
import { ArrowUpRight, Copy } from 'lucide-react';
import { useState } from 'react';
import { Modal } from '../Modal';

export function MessengerLinks({ compact = false }: { compact?: boolean }) {
  const [messenger, setMessenger] = useState('');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  return (
    <>
      <div
        className={`messengers ${compact ? 'messengers-compact' : ''}`}
        aria-label="Мессенджеры"
      >
        <a
          href="https://wa.me/79299112969"
          target="_blank"
          rel="noopener noreferrer"
        >
          WhatsApp
          <ArrowUpRight size={20} aria-hidden="true" />
        </a>
        <button
          onClick={() => {
            setMessenger('Telegram');
            setCopied(false);
            setCopyError('');
          }}
        >
          Telegram
          <ArrowUpRight size={20} aria-hidden="true" />
        </button>
        <button
          onClick={() => {
            setMessenger('MAX');
            setCopied(false);
            setCopyError('');
          }}
        >
          MAX
          <ArrowUpRight size={20} aria-hidden="true" />
        </button>
      </div>
      <Modal
        open={Boolean(messenger)}
        onClose={() => setMessenger('')}
        title={`Связаться в ${messenger}`}
        className="compact-modal"
      >
        <h2 data-initial-focus tabIndex={-1}>
          Связаться в {messenger}
        </h2>
        <p className="muted">
          Найдите нас в {messenger} по номеру телефона. Если профиль не
          находится, позвоните — поможем связаться.
        </p>
        <p className="messenger-number">{phone.label}</p>
        <button
          className="button wide"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(phone.raw);
              setCopied(true);
              setCopyError('');
            } catch {
              setCopied(false);
              setCopyError(
                'Не удалось скопировать номер. Выделите его и скопируйте вручную или позвоните нам.'
              );
            }
          }}
        >
          <Copy aria-hidden="true" />
          {copied ? 'Номер скопирован' : 'Скопировать номер'}
        </button>
        {copyError ? (
          <p className="field-error" role="alert">
            {copyError} <a href={phone.href}>Позвонить</a>
          </p>
        ) : null}
        <span role="status" className="sr-only">
          {copied ? 'Номер скопирован' : ''}
        </span>
      </Modal>
    </>
  );
}
