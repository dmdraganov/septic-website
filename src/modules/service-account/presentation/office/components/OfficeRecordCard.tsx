import type { ReactNode } from 'react';
import styles from './office-record-card.module.css';

export function OfficeRecordCard({
  title,
  status,
  children,
  facts,
  meta,
}: {
  title: ReactNode;
  status?: ReactNode;
  children?: ReactNode;
  facts?: readonly { label: string; value: ReactNode }[];
  meta?: ReactNode;
}) {
  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.title}>{title}</div>
        {status && <div className={styles.status}>{status}</div>}
      </div>
      {children}
      {facts?.length ? (
        <dl className={styles.facts}>
          {facts.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {meta && <div className={styles.meta}>{meta}</div>}
    </div>
  );
}
