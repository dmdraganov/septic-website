'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import {
  defaultComponents,
  defaultRehypePlugins,
  Streamdown,
  type Components,
} from 'streamdown';
import { rehypeDocumentContents } from '../lib/rehype-document-contents';
import styles from '../styles/document.module.css';

const rehypePlugins = [
  ...Object.values(defaultRehypePlugins),
  rehypeDocumentContents,
];
const MarkdownLink = defaultComponents.a;

const components: Components = {
  a: ({ href, node, ...props }) =>
    href?.startsWith('#') ? (
      <a href={href} {...props} />
    ) : (
      <MarkdownLink href={href} node={node} {...props} />
    ),
  h2: ({ children, id, tabIndex }) => (
    <h2 id={id} tabIndex={tabIndex}>
      {children}
    </h2>
  ),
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
        <p className={`caption ${styles.revision}`}>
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
          className={`${styles.body} space-y-0`}
          components={components}
          rehypePlugins={rehypePlugins}
          controls={false}
          skipHtml
        >
          {markdown}
        </Streamdown>
      ) : (
        <p>Документ временно недоступен.</p>
      )}
      <footer className={styles.related}>
        <Link className="arrow-link" href={relatedHref}>
          {relatedTitle}
          <ArrowRight size={20} aria-hidden="true" />
        </Link>
      </footer>
    </>
  );
}
