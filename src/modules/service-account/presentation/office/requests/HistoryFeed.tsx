'use client';

import { useState, type ReactNode } from 'react';
import { Disclosure } from '../office-ui';
import styles from './request-detail.module.css';

const filters = {
  all: 'Все',
  contact: 'Контакты',
  note: 'Заметки',
  other: 'События',
} as const;
const previewSize = 5;

export function HistoryFeed({
  entries,
}: {
  entries: { id: string; kind: string; content: ReactNode }[];
}) {
  const [filter, setFilter] = useState('all');
  const visible = entries.filter(
    ({ kind }) =>
      filter === 'all' ||
      (filter === 'other'
        ? kind !== 'contact' && kind !== 'note'
        : kind === filter)
  );
  const list = (items: typeof entries, start: number) => (
    <ol className="office-history" start={start}>
      {items.map(({ id, kind, content }) => (
        <li key={id} data-kind={kind}>
          {content}
        </li>
      ))}
    </ol>
  );
  return (
    <>
      <div className={styles.filters} role="group" aria-label="Фильтр истории">
        {Object.entries(filters).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === filter}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {visible.length ? (
        list(visible.slice(0, previewSize), 1)
      ) : (
        <p role="status" className="office-muted">
          Нет записей в этом разделе.
        </p>
      )}
      {visible.length > previewSize && (
        <Disclosure
          key={filter}
          title={`Предыдущие события (${visible.length - previewSize})`}
        >
          {list(visible.slice(previewSize), previewSize + 1)}
        </Disclosure>
      )}
    </>
  );
}
