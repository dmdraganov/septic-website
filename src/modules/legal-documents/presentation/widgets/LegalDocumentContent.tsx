'use client';

import { ArrowRight } from 'lucide-react';
import { SiteLink } from '@/shared/presentation/components/navigation/SiteLink';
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

const previewComponents: Components = {
  ...components,
  a: ({ href, children }) =>
    href?.startsWith('#') ? (
      <a href={href}>{children}</a>
    ) : href ? (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children} ↗ на сайт в новой вкладке
      </a>
    ) : (
      <>{children}</>
    ),
};

export function DocumentText({
  markdown,
  preview = false,
}: {
  markdown: string;
  preview?: boolean;
}) {
  return (
    <Streamdown
      mode="static"
      className={`${styles.body} space-y-0`}
      components={preview ? previewComponents : components}
      rehypePlugins={rehypePlugins}
      controls={false}
      skipHtml
    >
      {markdown}
    </Streamdown>
  );
}

export function LegalDocumentContent({
  markdown,
  publishedAt,
  relatedHref,
  relatedTitle,
  preview,
}: {
  markdown: string | undefined;
  publishedAt?: Date;
  relatedHref: string;
  relatedTitle: string;
  preview?: boolean;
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
        <DocumentText markdown={markdown} preview={preview} />
      ) : (
        <p>Документ временно недоступен.</p>
      )}
      <footer className={styles.related}>
        <SiteLink className="arrow-link" href={relatedHref}>
          {relatedTitle}
          <ArrowRight size={20} aria-hidden="true" />
        </SiteLink>
      </footer>
    </>
  );
}
