'use client';

import { EnquiryContext } from '../model/enquiry-context';
import { EnquiryForm } from '../widgets/EnquiryForm';
import { Modal } from '@/shared/presentation/components/Modal';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { emptyDraft, type Draft } from '../model/enquiry';
import { hasDraftChanges } from '../lib/validation';

export function EnquiryProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>({ ...emptyDraft });
  const [open, setOpen] = useState(false);
  const [extraDirty, setExtraDirty] = useState(false);
  const [external, setExternal] = useState<string | null>(null);
  const [edited, setEdited] = useState(false);
  const [resetVersion, setResetVersion] = useState(0);
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success'>(
    'idle'
  );
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (pending.current) clearTimeout(pending.current);
    },
    []
  );
  const allowExit = useRef(false);
  const dirty = hasDraftChanges(draft) || edited || extraDirty;
  useEffect(() => {
    if (!dirty) return;
    allowExit.current = false;
    const unload = (event: BeforeUnloadEvent) => {
      if (allowExit.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    const intercept = (event: MouseEvent) => {
      const link = (event.target as HTMLElement).closest<HTMLAnchorElement>(
        'a[href]'
      );
      if (
        !link ||
        event.defaultPrevented ||
        link.target === '_blank' ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      )
        return;
      const href = link.href;
      if (link.hasAttribute('download')) return;
      const destination = new URL(href);
      if (
        destination.origin === window.location.origin &&
        destination.pathname === window.location.pathname &&
        destination.search === window.location.search
      )
        return;
      event.preventDefault();
      setExternal(href);
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', intercept, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', intercept, true);
    };
  }, [dirty]);
  const close = () => {
    setOpen(false);
    if (status === 'success') setStatus('idle');
  };
  const stay = () => {
    setExternal(null);
  };
  const leave = () => {
    allowExit.current = true;
    if (pending.current) clearTimeout(pending.current);
    setStatus('idle');
    setResetVersion((version) => version + 1);
    setDraft({ ...emptyDraft });
    setEdited(false);
    setExtraDirty(false);
    setOpen(false);
    if (external) {
      const destination = new URL(external);
      if (destination.origin === window.location.origin) {
        router.push(
          destination.pathname + destination.search + destination.hash
        );
      } else {
        window.location.assign(external);
      }
      setExternal(null);
    }
  };
  const title =
    draft.topic === 'Монтаж'
      ? 'Заказать монтаж'
      : draft.topic === 'Обслуживание'
        ? 'Заказать обслуживание'
        : draft.model
          ? 'Оставить заявку'
          : 'Подобрать септик';
  return (
    <EnquiryContext.Provider
      value={{
        draft,
        setDraft: (next) => {
          setDraft(next);
          setEdited(true);
        },
        openEnquiry: (topic = 'Подбор септика', model = '') => {
          if (status === 'submitting') {
            setOpen(true);
            return;
          }
          setStatus('idle');
          setDraft((current) => ({ ...current, topic, model }));
          setOpen(true);
        },
        closeEnquiry: close,
        complete: () => {
          setStatus('idle');
          setResetVersion((version) => version + 1);
          setDraft({ ...emptyDraft });
          setEdited(false);
          close();
        },
        setExtraDirty,
        resetVersion,
        status,
        submitEnquiry: () => {
          if (status !== 'idle') return;
          setStatus('submitting');
          // UI prototype only. Replace the delay with the backend request;
          // clear the draft only after the server confirms persistence.
          pending.current = setTimeout(() => {
            pending.current = null;
            setDraft({ ...emptyDraft });
            setEdited(false);
            setResetVersion((version) => version + 1);
            setStatus('success');
          }, 800);
        },
      }}
    >
      {children}
      <Modal
        open={open}
        onClose={close}
        title={status === 'success' ? 'Заявка отправлена' : title}
        descriptionId={status === 'success' ? undefined : 'enquiry-description'}
        className={status === 'success' ? 'enquiry-success-modal' : ''}
      >
        {status !== 'success' ? (
          <>
            <h2 tabIndex={-1} data-initial-focus>
              {title}
            </h2>
            <p className="muted" id="enquiry-description">
              Расскажите немного о задаче — это поможет подобрать решение.
            </p>
          </>
        ) : null}
        <EnquiryForm inDialog />
      </Modal>
      <Modal
        open={Boolean(external)}
        onClose={stay}
        title="Уйти без отправки?"
        className="compact-modal"
      >
        <h2 tabIndex={-1} data-initial-focus>
          Уйти без отправки?
        </h2>
        <p className="muted">
          В форме остались изменения. При переходе черновик будет удалён.
        </p>
        <div className="button-row">
          <button className="button" onClick={stay}>
            Остаться
          </button>
          <button className="button secondary" onClick={leave}>
            Уйти без отправки
          </button>
        </div>
      </Modal>
    </EnquiryContext.Provider>
  );
}
