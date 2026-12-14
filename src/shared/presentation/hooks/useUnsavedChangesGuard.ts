'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { guardHistoryTraversal } from '../components/forms/HistoryTraversalListener';

const confirmedForms = new WeakSet<HTMLFormElement>();

type PendingNavigation = { href: string } | { form: HTMLFormElement };
type HistoryNavigation = EventTarget & {
  currentEntry?: { index: number } | null;
};
type HistoryNavigateEvent = Event & {
  navigationType: string;
  destination: { url: string; sameDocument: boolean };
};

function samePage(left: URL, right: URL) {
  return (
    left.origin === right.origin &&
    left.pathname === right.pathname &&
    left.search === right.search
  );
}

export function useUnsavedChangesGuard(
  hasChanges: boolean,
  onDiscard: () => void,
  watchHistory = false
) {
  const router = useRouter();
  const [pending, setPending] = useState<PendingNavigation | null>(null);
  const allowExit = useRef(false);
  const discard = useEffectEvent(onDiscard);

  useEffect(() => {
    if (!hasChanges) return;
    allowExit.current = false;
    const source = window.location.href;
    const sourceState = window.history.state;
    const navigation = (window as Window & { navigation?: HistoryNavigation })
      .navigation;
    const sourceIndex = navigation?.currentEntry?.index;
    let restoring = false;

    function confirmHistoryTraversal() {
      if (
        !window.confirm('Уйти без сохранения? Введённые данные будут потеряны.')
      )
        return false;
      allowExit.current = true;
      discard();
      return true;
    }

    function handleNavigate(event: Event) {
      const { navigationType, destination } = event as HistoryNavigateEvent;
      if (
        restoring ||
        allowExit.current ||
        !event.cancelable ||
        navigationType !== 'traverse' ||
        !destination.sameDocument ||
        samePage(new URL(source), new URL(destination.url))
      )
        return;
      // Cancel before the browser restores the previous entry's form values.
      if (!confirmHistoryTraversal()) event.preventDefault();
    }

    function handlePopState(event: PopStateEvent) {
      if (restoring) {
        restoring = false;
        event.stopImmediatePropagation();
        return;
      }
      if (allowExit.current) return;
      if (samePage(new URL(source), new URL(location.href))) return;
      if (confirmHistoryTraversal()) return;

      event.stopImmediatePropagation();
      const destinationIndex = navigation?.currentEntry?.index;
      if (
        sourceIndex != null &&
        destinationIndex != null &&
        sourceIndex !== destinationIndex
      ) {
        restoring = true;
        window.history.go(sourceIndex - destinationIndex);
      } else {
        window.history.pushState(sourceState, '', source);
      }
    }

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
    const removeTraversalGuard = watchHistory
      ? guardHistoryTraversal(handlePopState)
      : undefined;
    if (watchHistory) navigation?.addEventListener('navigate', handleNavigate);
    document.addEventListener('click', handleLinkClick, true);
    document.addEventListener('submit', handleFormSubmit, true);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      navigation?.removeEventListener('navigate', handleNavigate);
      removeTraversalGuard?.();
      document.removeEventListener('click', handleLinkClick, true);
      document.removeEventListener('submit', handleFormSubmit, true);
    };
  }, [hasChanges, watchHistory]);

  function cancelNavigation() {
    setPending(null);
  }

  function confirmNavigation() {
    if (!pending) return;
    setPending(null);
    if ('form' in pending) {
      const { form } = pending;
      if (form.method.toLowerCase() === 'get') {
        allowExit.current = true;
        onDiscard();
      }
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
