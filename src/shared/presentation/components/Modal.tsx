'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

let locks = 0;
let originalOverflow = '';
let originalPaddingRight = '';

export function Modal({
  id,
  open,
  onClose,
  title,
  showHeading = false,
  descriptionId,
  children,
  className = '',
}: {
  id?: string;
  open: boolean;
  onClose: () => void;
  title: string;
  showHeading?: boolean;
  descriptionId?: string;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open || !ref.current) return;
    const dialog = ref.current;
    const trigger = document.activeElement as HTMLElement | null;
    if (locks++ === 0) {
      originalOverflow = document.body.style.overflow;
      originalPaddingRight = document.body.style.paddingRight;
      const scrollbarWidth =
        window.innerWidth - document.documentElement.clientWidth;
      if (scrollbarWidth > 0) {
        const paddingRight = parseFloat(
          getComputedStyle(document.body).paddingRight
        );
        document.body.style.paddingRight = `${paddingRight + scrollbarWidth}px`;
      }
      document.body.style.overflow = 'hidden';
    }
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-initial-focus]')?.focus();
    return () => {
      dialog.close();
      if (--locks === 0) {
        document.body.style.overflow = originalOverflow;
        document.body.style.paddingRight = originalPaddingRight;
      }
      if (trigger?.isConnected) trigger.focus();
    };
  }, [open]);
  const closeButton = (
    <button
      type="button"
      className="icon-button modal-close"
      onClick={onClose}
      aria-label="Закрыть диалог"
    >
      <X aria-hidden="true" />
    </button>
  );
  return (
    <dialog
      ref={ref}
      id={id}
      className={`modal ${className}`}
      aria-labelledby={titleId}
      aria-describedby={open ? descriptionId : undefined}
      onCancel={(event) => {
        event.stopPropagation();
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const box = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < box.left ||
            event.clientX > box.right ||
            event.clientY < box.top ||
            event.clientY > box.bottom
          )
            onClose();
        }
      }}
    >
      {showHeading ? (
        <header className="modal-header">
          <h2 id={titleId} tabIndex={-1} data-initial-focus>
            {title}
          </h2>
          {closeButton}
        </header>
      ) : (
        <>
          <span id={titleId} className="sr-only">
            {title}
          </span>
          {closeButton}
        </>
      )}
      {open ? children : null}
    </dialog>
  );
}
