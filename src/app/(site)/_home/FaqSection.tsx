'use client';

import { phone } from '@/shared/presentation/data/contacts';
import { faq } from './faq';
import { Minus, Phone, Plus } from 'lucide-react';
import { useId, useState } from 'react';
import faqStyles from './faq.module.css';

function FaqItem({
  question,
  answer,
  initialOpen,
}: {
  question: string;
  answer: string;
  initialOpen: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  const id = useId();
  return (
    <div className={`${faqStyles.faqItem} ${open ? 'is-open' : ''}`}>
      <h3>
        <button
          id={`${id}-question`}
          aria-expanded={open}
          aria-controls={`${id}-answer`}
          onClick={() => setOpen(!open)}
        >
          {question}
          {open ? <Minus aria-hidden="true" /> : <Plus aria-hidden="true" />}
        </button>
      </h3>
      <div
        id={`${id}-answer`}
        role="region"
        aria-labelledby={`${id}-question`}
        hidden={!open}
      >
        <p>{answer}</p>
      </div>
    </div>
  );
}

export function FaqSection() {
  return (
    <section className="section" id="faq" aria-labelledby="faq-title">
      <div className={`${faqStyles.faqGrid} container`}>
        <h2 id="faq-title">Разберёмся в деталях</h2>
        <div className={faqStyles.faqList}>
          {faq.map((item, index) => (
            <FaqItem key={item.question} {...item} initialOpen={index === 0} />
          ))}
        </div>
        <div className={faqStyles.faqSupport}>
          <p className="section-intro">
            Не нашли ответ? Обсудим ваш участок по телефону.
          </p>
          <a className={`arrow-link ${faqStyles.faqPhone}`} href={phone.href}>
            <span>
              <Phone aria-hidden="true" />
              {phone.label}
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}
