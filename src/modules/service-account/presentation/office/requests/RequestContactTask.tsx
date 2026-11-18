'use client';

import { useEffect, useRef, type ReactNode } from 'react';

export function RequestContactTask({
  id,
  resolved,
  children,
}: {
  id: string;
  resolved: boolean;
  children: ReactNode;
}) {
  const focusWithin = useRef(false);
  const status = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (resolved && focusWithin.current) status.current?.focus();
  }, [resolved]);

  return (
    <div
      id={id}
      onFocusCapture={() => {
        focusWithin.current = true;
      }}
      onBlurCapture={(event) => {
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          focusWithin.current = false;
        }
      }}
    >
      {resolved && (
        <p ref={status} tabIndex={-1} role="status">
          Задача связи закрыта.
        </p>
      )}
      {children}
    </div>
  );
}
