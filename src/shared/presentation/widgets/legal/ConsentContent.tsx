import { Fragment } from 'react';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { CONSENT_DOCUMENT_SECTIONS } from '../../data/consent-document';

export function ConsentContent() {
  return (
    <>
      {CONSENT_DOCUMENT_SECTIONS.map(({ title, paragraphs }) => (
        <Fragment key={title}>
          <h2>{title}</h2>
          {paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </Fragment>
      ))}
      <Link className="arrow-link" href="/privacy">
        Политика обработки персональных данных
        <ArrowRight size={20} aria-hidden="true" />
      </Link>
    </>
  );
}
