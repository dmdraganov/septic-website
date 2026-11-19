'use client';

import { RequestButton } from '../components/RequestButton';

export function FinalCta() {
  return (
    <section className="cta-section container" aria-labelledby="cta-title">
      <div className="cta-panel">
        <div>
          <h2 id="cta-title">
            Поможем выбрать септик
            <br className="desktop-break" /> для вашего участка
          </h2>
          <p>Расскажите о доме и участке. Мы предложим подходящее решение.</p>
        </div>
        <RequestButton className="button accent" arrow={false} />
      </div>
    </section>
  );
}
