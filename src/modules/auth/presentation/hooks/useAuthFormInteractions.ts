import { useEffect, useRef, type FocusEvent } from 'react';

function handleBlurCapture(event: FocusEvent<HTMLFormElement>) {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) return;

  const next = event.relatedTarget;
  const movingToAction =
    next instanceof HTMLElement && next.matches('button, a[href]');
  const empty = input.type !== 'checkbox' && input.value === '';

  // Defer validation while an action is being pressed so an inline error
  // cannot shift the button before the click completes.
  if (movingToAction || empty) event.stopPropagation();
}

export function useAuthFormInteractions(submitCount: number, busy: boolean) {
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (submitCount > 0 && !busy) {
      ref.current
        ?.querySelector<HTMLElement>('[aria-invalid="true"]:enabled')
        ?.focus();
    }
  }, [submitCount, busy]);

  return { ref, onBlurCapture: handleBlurCapture };
}
