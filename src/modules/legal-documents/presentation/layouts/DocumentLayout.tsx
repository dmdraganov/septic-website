import type { ReactNode } from 'react';
import { PageTitle } from '@/shared/presentation/widgets/PageTitle';

export function DocumentLayout({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="document-layout">
      <PageTitle title={title} />
      <article className="document-page container">{children}</article>
    </div>
  );
}
