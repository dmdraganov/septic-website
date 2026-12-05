'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { Streamdown, type Components } from 'streamdown';

const components: Components = {
  h2: ({ children, id }) => <h2 id={id}>{children}</h2>,
  p: ({ children }) => <p>{children}</p>,
};

export function LegalDocumentContent({
  markdown,
  publishedAt,
  relatedHref,
  relatedTitle,
}: {
  markdown: string | undefined;
  publishedAt?: Date;
  relatedHref: string;
  relatedTitle: string;
}) {
  return (
    <>
      {publishedAt && (
        <p className="caption">
          Редакция от{' '}
          <time dateTime={publishedAt.toISOString()}>
            {new Intl.DateTimeFormat('ru-RU', {
              dateStyle: 'long',
              timeZone: 'Europe/Moscow',
            }).format(publishedAt)}
          </time>
        </p>
      )}
      {markdown ? (
        <Streamdown
          mode="static"
          className="contents"
          components={components}
          controls={false}
          skipHtml
        >
          {markdown}
        </Streamdown>
      ) : (
        <p>Документ временно недоступен.</p>
      )}
      <Link className="arrow-link" href={relatedHref}>
        {relatedTitle}
        <ArrowRight size={20} aria-hidden="true" />
      </Link>
    </>
  );
}
