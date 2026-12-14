import { RequestButton } from '@/modules/requests/presentation/ui/components/RequestButton';
import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './account-shell.module.css';

export function AccountSection({
  title,
  showNewRequest = false,
  children,
}: {
  title: string;
  showNewRequest?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <header className={styles.sectionHeader}>
        <h1>{title}</h1>
        {showNewRequest && (
          <RequestButton
            id="page-request-action"
            className={`button ${styles.newRequest}`}
            arrow={false}
          >
            <Plus aria-hidden="true" />
            Новая заявка
          </RequestButton>
        )}
      </header>
      {children}
    </>
  );
}
