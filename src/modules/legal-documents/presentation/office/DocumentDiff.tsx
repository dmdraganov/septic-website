'use client';

import { useState } from 'react';
import { Streamdown } from 'streamdown';
import {
  readingChange,
  type compareMarkdown,
} from '../../domain/compare-markdown';
import styles from './documents.module.css';

function FragmentText({ text }: { text: string }) {
  return (
    <Streamdown
      mode="static"
      skipHtml
      controls={false}
      components={{
        a: ({ children, href }) => (
          <>
            {children} <span className={styles.destination}>({href})</span>
          </>
        ),
        img: ({ alt, src }) => (
          <>
            {alt} ({typeof src === 'string' ? src : ''})
          </>
        ),
      }}
    >
      {text}
    </Streamdown>
  );
}

export function DocumentDiff({
  comparison,
}: {
  comparison: ReturnType<typeof compareMarkdown> | undefined;
}) {
  const [source, setSource] = useState(false);
  if (!comparison)
    return (
      <p role="alert">
        Не удалось сравнить редакции. Обновите страницу и повторите попытку.
      </p>
    );
  if (!comparison.length) return <p role="status">Изменений нет</p>;
  return (
    <div className={styles.diff}>
      <button
        type="button"
        className="action-button action-secondary"
        aria-pressed={source}
        onClick={() => setSource(!source)}
      >
        Исходный Markdown
      </button>
      {comparison.some((change) => !change.precise) && (
        <p>
          Некоторые участки сопоставлены приблизительно. Проверьте исходный
          Markdown.
        </p>
      )}
      <ol aria-label="Изменённые участки">
        {comparison.map((change) => {
          const { prefix, suffix, removed, added } = source
            ? { ...change, prefix: '', suffix: '' }
            : readingChange(change.removed, change.added);
          return (
            <li key={`${change.beforeLine}:${change.afterLine}`}>
              {prefix.trim() && <FragmentText text={prefix} />}
              <div className={styles.pair}>
                {(
                  [
                    ['Было', removed, change.beforeLine],
                    ['Стало', added, change.afterLine],
                  ] as const
                ).map(([label, text, line]) => (
                  <section key={label} data-changed={text !== null}>
                    <strong>{label}</strong>
                    {text === null ? (
                      <p>—</p>
                    ) : source ? (
                      <>
                        <small>Строка {line}</small>
                        <pre>{text || 'Пустая строка'}</pre>
                      </>
                    ) : text.trim() ? (
                      <FragmentText text={text} />
                    ) : (
                      <p>Пустая строка</p>
                    )}
                  </section>
                ))}
              </div>
              {suffix.trim() && <FragmentText text={suffix} />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
