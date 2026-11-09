import type { ReactNode } from 'react';
import styles from './auth.module.css';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`container ${styles.layout}`}>
      <section className={styles.panel} aria-labelledby="auth-title">
        {children}
      </section>
    </div>
  );
}
