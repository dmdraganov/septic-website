'use client';

import { useRef, useState, type ReactNode } from 'react';
import { OfficeMarkdown } from '@/modules/service-account/presentation/office/OfficeMarkdown';
import { OfficeSummary } from '@/modules/service-account/presentation/office/OfficeSummary';
import { compareMarkdown } from '../../domain/compare-markdown';
import { DocumentDiff } from './DocumentDiff';
import styles from './documents.module.css';

export function DocumentEditor({
  initial,
  saved,
  savedLabel,
}: {
  initial: string;
  saved?: ReactNode;
  savedLabel?: string;
}) {
  const texts = useRef({ baseline: initial, value: initial });
  const local = useRef<HTMLDetailsElement>(null);
  const [dirty, setDirty] = useState(false);
  const [comparison, setComparison] = useState<
    ReturnType<typeof compareMarkdown> | null | undefined
  >(null);
  return (
    <>
      <div id="document-comparison" tabIndex={-1} className={styles.comparison}>
        <details
          ref={local}
          onToggle={(event) => {
            if (!event.currentTarget.open) return;
            const { baseline, value } = texts.current;
            try {
              setComparison(compareMarkdown(baseline, value));
            } catch {
              setComparison(undefined);
            }
          }}
        >
          <OfficeSummary>Мои несохранённые правки</OfficeSummary>
          {comparison !== null && <DocumentDiff comparison={comparison} />}
        </details>
        {savedLabel ? (
          <details>
            <OfficeSummary>{savedLabel}</OfficeSummary>
            {dirty && (
              <p role="status">
                Несохранённые правки в это сравнение не входят.
              </p>
            )}
            {saved}
          </details>
        ) : (
          saved
        )}
      </div>
      <OfficeMarkdown
        initial={initial}
        onEdit={(baseline, value) => {
          texts.current = { baseline, value };
          setDirty(value !== baseline);
          setComparison(null);
          if (local.current?.open) local.current.open = false;
        }}
      />
    </>
  );
}
