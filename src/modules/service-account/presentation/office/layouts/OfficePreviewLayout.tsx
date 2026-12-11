import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import '../styles/index.css';
import styles from './office-preview.module.css';

export function OfficePreviewLayout({
  backHref,
  title,
  status,
  navigation,
  children,
}: {
  backHref: string;
  title: string;
  status?: string;
  navigation?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <header className={`office ${styles.toolbar}`}>
        <div className={`container ${styles.controls}`}>
          <div className={styles.heading}>
            <Link className="office-text-link" href={backHref}>
              <ArrowLeft size={18} aria-hidden />К редактированию
            </Link>
            <p className="caption">
              <strong>{title}</strong>
              {status && ` · ${status}`}
            </p>
          </div>
          {navigation}
        </div>
      </header>
      <main>{children}</main>
    </>
  );
}
