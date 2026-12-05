'use client';

import { useEffect, useState } from 'react';
import type { FormLoadStatus } from '@/shared/presentation/components/forms/FormLoadFeedback';

export function useConsentVersion() {
  const [consentVersionId, setConsentVersionId] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();

    async function load() {
      try {
        const response = await fetch('/api/documents/consent/current', {
          cache: 'no-store',
          signal: request.signal,
        });
        if (!response.ok) throw new Error('Consent document unavailable');

        const { id } = await response.json();
        if (!Number.isSafeInteger(id) || id <= 0) {
          throw new Error('Invalid consent document ID');
        }
        if (!request.signal.aborted) setConsentVersionId(id);
      } catch {
        if (!request.signal.aborted) setFailed(true);
      }
    }

    void load();
    return () => request.abort();
  }, [attempt]);

  function retry() {
    setConsentVersionId(null);
    setFailed(false);
    setAttempt((previous) => previous + 1);
  }

  const consentStatus: FormLoadStatus =
    consentVersionId !== null
      ? 'ready'
      : failed
        ? 'error'
        : attempt > 0
          ? 'retrying'
          : 'loading';

  return { consentVersionId, setConsentVersionId, consentStatus, retry };
}
