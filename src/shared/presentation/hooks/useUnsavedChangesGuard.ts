'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export function useUnsavedChangesGuard(
  hasChanges: boolean,
  onDiscard: () => void
) {
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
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
      const current = window.location;
      if (
        destination.origin === current.origin &&
        destination.pathname === current.pathname &&
        destination.search === current.search
      ) {
        return;
      }

      event.preventDefault();
      setPendingHref(destination.href);
    }

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('click', handleLinkClick, true);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('click', handleLinkClick, true);
    };
  }, [hasChanges]);

  function cancelNavigation() {
    setPendingHref(null);
  }

  function confirmNavigation() {
    if (!pendingHref) return;
    allowExit.current = true;
    onDiscard();
    setPendingHref(null);

    const destination = new URL(pendingHref);
    if (destination.origin === window.location.origin) {
      router.push(destination.pathname + destination.search + destination.hash);
    } else {
      window.location.assign(pendingHref);
    }
  }

  return {
    isConfirming: pendingHref !== null,
    cancelNavigation,
    confirmNavigation,
  };
}
