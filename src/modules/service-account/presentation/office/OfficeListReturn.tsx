'use client';

import { useEffect, useRef } from 'react';

// A streamed list may arrive after the router has tried to find the fragment.
export function OfficeListReturn({
  path,
  page,
  requested,
}: {
  path: string;
  page?: number;
  requested?: string;
}) {
  const notice = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const url = new URL(location.href);
    if (url.pathname !== path) return;
    if (page && requested && Number(requested) !== page) {
      if (page === 1) url.searchParams.delete('page');
      else url.searchParams.set('page', String(page));
      history.replaceState(null, '', url.href);
    }
    const id = url.hash.slice(1);
    const region = notice.current?.closest('section');
    if (!region || !id || id === region.id) return;
    const row = document.getElementById(id);
    if (row && !region.contains(row)) return;
    if (
      !row &&
      !/^(today-task|request|review|client|account|product|event|document|audit|revision)-[\w-]+$/.test(
        id
      )
    )
      return;
    if (!row && notice.current) {
      notice.current.textContent = 'Запись больше не входит в эту выборку.';
    }
    const target = row ?? region;
    target.scrollIntoView({ block: row ? 'nearest' : 'start' });
    const focus =
      row?.querySelector<HTMLElement>('a, button, summary') ?? target;
    if (focus === target) focus.tabIndex = -1;
    focus.focus({ preventScroll: true });
  }, [path, page, requested]);
  return <span className="empty:hidden" role="status" ref={notice} />;
}
