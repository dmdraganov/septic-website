'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const confirmedForms = new WeakSet<HTMLFormElement>();

type PendingNavigation = { href: string } | { form: HTMLFormElement };

export function useUnsavedChangesGuard(
  hasChanges: boolean,
  onDiscard: () => void
) {
  const router = useRouter();
  const [pending, setPending] = useState<PendingNavigation | null>(null);
  const allowExit = useRef(false);

  useEffect(() => {
    if (!hasChanges) return;
    allowExit.current = false;

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (allowExit.current) return;
      event.preventDefault();
      event.returnValue = '';
    }

    function handleLinkClick(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      ) {
        return;
      }

      const link = event.target.closest<HTMLAnchorElement>('a[href]');
      if (!link || link.target === '_blank' || link.hasAttribute('download')) {
        return;
      }

      const destination = new URL(link.href);
      if (destination.protocol !== 'http:' && destination.protocol !== 'https:')
        return;
      const current = window.location;
      if (
        destination.origin === current.origin &&
        destination.pathname === current.pathname &&
        destination.search === current.search
      ) {
        return;
      }

      event.preventDefault();
      setPending({ href: destination.href });
    }

    function handleFormSubmit(event: SubmitEvent) {
      const form = event.target;
      if (
        event.defaultPrevented ||
        !(form instanceof HTMLFormElement) ||
        !form.hasAttribute('data-confirm-navigation') ||
        confirmedForms.has(form)
      ) {
        return;
      }
      event.preventDefault();
      setPending({ form });
    }

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('click', handleLinkClick, true);
    document.addEventListener('submit', handleFormSubmit, true);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('click', handleLinkClick, true);
      document.removeEventListener('submit', handleFormSubmit, true);
    };
  }, [hasChanges]);

  function cancelNavigation() {
    setPending(null);
  }

  function confirmNavigation() {
    if (!pending) return;
    setPending(null);
    if ('form' in pending) {
      const { form } = pending;
      confirmedForms.add(form);
      try {
        form.requestSubmit();
      } finally {
        confirmedForms.delete(form);
      }
      return;
    }

    onDiscard();

    const destination = new URL(pending.href);
    if (destination.origin === window.location.origin) {
      router.push(destination.pathname + destination.search + destination.hash);
    } else {
      allowExit.current = true;
      window.location.assign(pending.href);
    }
  }

  return {
    isConfirming: pending !== null,
    cancelNavigation,
    confirmNavigation,
  };
}
