'use client';

import Link from 'next/link';

export default function OfficeError({ retry }: { retry: () => void }) {
  return (
    <section className="office-panel">
      <h1>Не удалось загрузить раздел</h1>
      <div role="alert">
        <p>Раздел временно недоступен. Повторите загрузку.</p>
      </div>
      <div className="action-row">
        <button className="action-button" type="button" onClick={retry}>
          Повторить загрузку
        </button>
        <Link href="/admin" className="action-button action-secondary">
          К разделу «Сегодня»
        </Link>
      </div>
    </section>
  );
}
