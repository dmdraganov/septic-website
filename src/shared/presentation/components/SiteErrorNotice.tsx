'use client';

import Link from 'next/link';
import { phone } from '@/shared/presentation/data/contacts';

export function SiteErrorNotice({ retry }: { retry: () => void }) {
  return (
    <section className="section container">
      <h1>Не удалось загрузить страницу</h1>
      <p role="alert">Попробуйте загрузить её ещё раз.</p>
      <div className="action-row">
        <button className="button" type="button" onClick={retry}>
          Повторить загрузку
        </button>
        <Link className="text-button" href="/contacts">
          Контакты
        </Link>
        <a className="text-button" href={phone.href}>
          {phone.label}
        </a>
      </div>
    </section>
  );
}
