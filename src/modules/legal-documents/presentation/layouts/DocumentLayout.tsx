import type { ReactNode } from 'react';
import { PageTitle } from '@/shared/presentation/widgets/PageTitle';
import styles from '../styles/document.module.css';

export function DocumentLayout({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.layout}>
      <PageTitle title={title} />
      <article className={`container ${styles.page}`} data-legal-document>
        {children}
      </article>
    </div>
  );
}
