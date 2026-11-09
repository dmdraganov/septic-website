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
      <article className="document-page container">
        <p className="demo-note">
          Проект документа. Перед публикацией необходимо заполнить реквизиты
          оператора и подтвердить условия обработки данных.
        </p>
        {children}
      </article>
    </>
  );
}
