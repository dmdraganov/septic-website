'use client';

import { useState } from 'react';
import { Clock3, MapPin, Phone, Copy, ArrowUpRight } from 'lucide-react';
import { phone } from '../data/site';
import { Modal } from './Modal';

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
export function ContactDetails() {
  return (
    <div className="contact-details">
      <div className="contact-item">
        <Phone aria-hidden="true" />
        <div>
          <span className="caption">Позвоните нам</span>
          <a className="contact-phone" href={phone.href}>
            {phone.label}
          </a>
        </div>
      </div>
      <div className="contact-item">
        <Clock3 aria-hidden="true" />
        <div>
          <span className="caption">Часы работы</span>
          <p>С 9:00 до 19:00</p>
        </div>
      </div>
      <div className="contact-item">
        <MapPin aria-hidden="true" />
        <div>
          <span className="caption">Регион работы</span>
          <p>Москва и Московская область</p>
        </div>
      </div>
      <div className="contact-messengers">
        <h3>Удобнее написать?</h3>
        <p className="muted">Расскажите о задаче в мессенджере.</p>
        <MessengerLinks />
      </div>
    </div>
  );
}
