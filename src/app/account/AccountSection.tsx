import { accountSections } from '@/shared/presentation/data/account-sections';
import { PageTitle } from '@/shared/presentation/widgets/PageTitle';
import type { ReactNode } from 'react';
const parent = { href: accountSections.profile.href, label: 'Личный кабинет' };

export function AccountSection({
  title,
  intro,
  showParent = true,
  children,
}: {
  title: string;
  intro?: string;
  showParent?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <PageTitle
        title={title}
        intro={intro}
        parent={showParent ? parent : undefined}
      />
      {children}
    </>
  );
}
