'use client';

import { useLayoutEffect } from 'react';

const guards = new Set<(event: PopStateEvent) => void>();

export function guardHistoryTraversal(handler: (event: PopStateEvent) => void) {
  guards.add(handler);
  return () => {
    guards.delete(handler);
  };
}

export function HistoryTraversalListener() {
  useLayoutEffect(() => {
    function onPopState(event: PopStateEvent) {
      for (const guard of guards) guard(event);
    }
    // Register before the router's effect, which restores the previous screen.
    window.addEventListener('popstate', onPopState, true);
    return () => window.removeEventListener('popstate', onPopState, true);
  }, []);
  return null;
}
