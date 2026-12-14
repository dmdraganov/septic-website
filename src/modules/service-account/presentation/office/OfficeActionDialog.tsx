'use client';

import { Pencil } from 'lucide-react';
import {
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Modal } from '@/shared/presentation/components/Modal';
import {
  LeaveFormDialog,
  useHasUnsavedActionChanges,
} from '@/shared/presentation/components/forms/ActionForm';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';
import { ActionFeedback, panelFeedback } from './OfficeActionRegion';
import { dialogForm } from './OfficeForm';
import styles from './styles/action-dialog.module.css';

const triggerClasses = {
  primary: 'action-button',
  secondary: 'action-button action-secondary',
  danger: 'action-button action-danger-outline',
  edit: `icon-button ${styles.edit}`,
};

export function OfficeActionDialog({
  id,
  title,
  label = title,
  variant = 'secondary',
  initiallyOpen = false,
  children,
}: {
  id?: string;
  title: string;
  label?: string;
  variant?: keyof typeof triggerClasses;
  initiallyOpen?: boolean;
  children: ReactNode;
}) {
  const formId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const fromLink = useRef(initiallyOpen);
  const saved = useRef(false);
  const [open, setOpen] = useState(initiallyOpen);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string>();
  const report = useContext(panelFeedback) ?? setMessage;
  const dirty = useHasUnsavedActionChanges(formId);

  useEffect(() => {
    const button = trigger.current;
    const section = button?.closest('section');
    return () => {
      if (!saved.current || button?.isConnected || !section?.isConnected)
        return;
      if (document.activeElement !== document.body) return;
      const heading =
        section.querySelector<HTMLElement>('h2, h3') ??
        document.querySelector<HTMLElement>('main h1');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus();
      }
    };
  }, []);

  function finish() {
    setConfirming(false);
    setOpen(false);
    if (!fromLink.current) return;
    fromLink.current = false;
    const url = new URL(window.location.href);
    const focus = url.searchParams.get('focus');
    const anchor = id ?? trigger.current?.closest('section')?.id;
    if (!focus || anchor !== `request-${focus}`) return;
    url.searchParams.delete('focus', focus);
    window.history.replaceState(null, '', url);
  }

  function close() {
    if (document.getElementById(formId)?.getAttribute('aria-busy') === 'true')
      return;
    if (dirty) setConfirming(true);
    else finish();
  }
  function onSuccess(result: FormActionResult) {
    finish();
    if (result.href) return;
    saved.current = true;
    report(result.message ?? 'Изменения сохранены.');
  }
  return (
    <>
      <button
        ref={trigger}
        id={id}
        type="button"
        aria-haspopup="dialog"
        className={triggerClasses[variant]}
        title={title}
        aria-label={variant === 'edit' ? title : undefined}
        onClick={() => {
          saved.current = false;
          report();
          setOpen(true);
        }}
      >
        {variant === 'edit' ? <Pencil size={18} aria-hidden /> : label}
      </button>
      <Modal
        returnFocusRef={trigger}
        open={open}
        onClose={close}
        title={title}
        showHeading
        className={`compact-modal ${styles.dialog}`}
      >
        <dialogForm.Provider value={{ id: formId, onSuccess }}>
          {children}
        </dialogForm.Provider>
      </Modal>
      {confirming && (
        <LeaveFormDialog
          closing
          navigation={{
            isConfirming: true,
            cancelNavigation: () => setConfirming(false),
            confirmNavigation: finish,
          }}
        />
      )}
      <ActionFeedback message={message} />
    </>
  );
}
