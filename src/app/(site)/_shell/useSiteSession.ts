import { useCallback, useEffect, useState } from 'react';
import { siteSessionChanged } from '@/modules/auth/presentation/session-events';
import type { RequestContact } from '@/modules/requests/presentation/ui/model/request-contact-context';

type SessionContact = RequestContact & { id: number; showOfficeLink: boolean };

type Session =
  | { status: 'loading' | 'unavailable'; contact: null }
  | { status: 'ready'; contact: SessionContact | null };

export function useSiteSession() {
  const [session, setSession] = useState<Session>({
    status: 'loading',
    contact: null,
  });
  const [revision, setRevision] = useState(0);
  const retry = useCallback(() => setRevision((current) => current + 1), []);

  useEffect(() => {
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) retry();
    }

    window.addEventListener(siteSessionChanged, retry);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener(siteSessionChanged, retry);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [retry]);

  useEffect(() => {
    const controller = new AbortController();
    async function loadSession() {
      try {
        const response = await fetch('/api/account/session', {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Session lookup failed');
        const contact: SessionContact | null = await response.json();
        if (!controller.signal.aborted)
          setSession({ status: 'ready', contact });
      } catch {
        if (!controller.signal.aborted)
          setSession({ status: 'unavailable', contact: null });
      }
    }
    void loadSession();
    return () => controller.abort();
  }, [revision]);

  return { ...session, retry };
}
