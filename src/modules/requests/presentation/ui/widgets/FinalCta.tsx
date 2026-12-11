'use client';

import { RequestButton } from '../components/RequestButton';
import finalCtaStyles from '../styles/final-cta.module.css';

export function FinalCta({ preview = false }: { preview?: boolean }) {
  return (
    <section
      className={`${finalCtaStyles.ctaSection} container`}
      aria-labelledby="cta-title"
    >
      <div className={finalCtaStyles.ctaPanel}>
        <div>
          <h2 id="cta-title">
            Поможем выбрать септик
            <br className="desktop-break" /> для вашего участка
          </h2>
          <p>Расскажите о доме и участке. Мы предложим подходящее решение.</p>
        </div>
        <RequestButton
          className="button accent"
          arrow={false}
          preview={preview}
        />
      </div>
    </section>
  );
}
