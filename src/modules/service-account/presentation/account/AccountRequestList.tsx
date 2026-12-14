'use client';

import { useEffect, useRef, type ReactNode } from 'react';

export function AccountRequestList({
  children,
  requestId,
}: {
  children: ReactNode;
  requestId?: number;
}) {
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function revealRequest() {
      const id = requestId
        ? `request-${requestId}`
        : window.location.hash.slice(1);
      if (!/^request-\d+$/.test(id)) return;
      const target = document.getElementById(id);
      if (!target || !list.current?.contains(target)) return;
      const request = id.slice('request-'.length);
      const url = new URL(window.location.href);
      if (!url.searchParams.getAll('request').includes(request)) {
        url.searchParams.append('request', request);
        window.history.replaceState(null, '', url);
      }
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start', behavior: 'instant' });
    }

    // The card may arrive after the initial hash scroll with streamed data.
    revealRequest();
    window.addEventListener('hashchange', revealRequest);
    return () => window.removeEventListener('hashchange', revealRequest);
  }, [requestId]);

  return <div ref={list}>{children}</div>;
}
