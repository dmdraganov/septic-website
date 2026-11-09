'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { Streamdown, type Components } from 'streamdown';

const components: Components = {
  h2: ({ children }) => <h2>{children}</h2>,
  p: ({ children }) => <p>{children}</p>,
};

export function LegalDocumentContent({
  markdown,
  relatedHref,
  relatedTitle,
}: {
  markdown: string | undefined;
  relatedHref: string;
  relatedTitle: string;
}) {
  return (
    <>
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
