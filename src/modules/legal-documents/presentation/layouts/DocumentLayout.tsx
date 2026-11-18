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
    <>
      <PageTitle title={title} />
      <article className="document-page container">{children}</article>
    </>
  );
}
