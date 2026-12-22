'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import '../styles/index.css';
import styles from './office-preview.module.css';

export function OfficePreviewLayout({
  backHref,
  title,
  status,
  navigation,
  action,
  children,
}: {
  backHref: string;
  title: ReactNode;
  status?: string;
  navigation?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  const toolbar = useRef<HTMLElement>(null);
  const command = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const header = toolbar.current;
    if (!header) return;
    const root = document.documentElement;
    const update = () =>
      root.style.setProperty(
        '--office-preview-height',
        `${header.offsetHeight}px`
      );
    const observer = new ResizeObserver(update);
    observer.observe(header);
    update();
    return () => {
      observer.disconnect();
      root.style.removeProperty('--office-preview-height');
    };
  }, []);

  return (
    <>
      <header ref={toolbar} className={`office ${styles.toolbar}`}>
        <div className={`container ${styles.controls}`}>
          <Link className="office-text-link" href={backHref}>
            <ArrowLeft size={18} aria-hidden />К редактору
          </Link>
          <p className={`caption ${styles.heading}`}>
            <span className={`inline-meta ${styles.headingMeta}`}>
              <strong>{title}</strong>
              {status && <span>{status}</span>}
            </span>
          </p>
          {action && (
            <div className={styles.action} ref={command}>
              {action}
            </div>
          )}
        </div>
      </header>
      {navigation && (
        <div className={`office ${styles.navigation}`}>
          <div className="container">{navigation}</div>
        </div>
      )}
      <main className={styles.main}>
        {children}
        {action && (
          <div className={`container ${styles.end}`}>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                const target = command.current?.querySelector<HTMLElement>(
                  'button:not(:disabled), a[href]'
                );
                target?.focus({ preventScroll: true });
                toolbar.current?.scrollIntoView({ block: 'start' });
              }}
            >
              К публикации
            </button>
          </div>
        )}
      </main>
    </>
  );
}
