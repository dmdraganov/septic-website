'use client';

import { phone } from '@/shared/presentation/data/contacts';
import { faq } from './faq';
import { Minus, Phone, Plus } from 'lucide-react';
import { useId, useState } from 'react';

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
    <div className={`faq-item ${open ? 'is-open' : ''}`}>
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
      <div className="faq-grid container">
        <div>
          <h2 id="faq-title">
            Разберёмся <br />в деталях
          </h2>
          <p className="section-intro">
            Не нашли ответ? Обсудим ваш участок по телефону.
          </p>
          <a className="arrow-link faq-phone" href={phone.href}>
            <span>
              <Phone aria-hidden="true" />
              {phone.label}
            </span>
          </a>
        </div>
        <div className="faq-list">
          {faq.map((item, index) => (
            <FaqItem key={item.question} {...item} initialOpen={index === 0} />
          ))}
        </div>
      </div>
    </section>
  );
}
