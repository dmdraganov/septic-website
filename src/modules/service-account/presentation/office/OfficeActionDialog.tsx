'use client';

import { Pencil } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { Modal } from '@/shared/presentation/components/Modal';
import {
  LeaveFormDialog,
  useHasUnsavedActionChanges,
} from '@/shared/presentation/components/forms/ActionForm';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';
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
  const [open, setOpen] = useState(initiallyOpen);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string>();
  const dirty = useHasUnsavedActionChanges(formId);
  function close() {
    if (document.getElementById(formId)?.getAttribute('aria-busy') === 'true')
      return;
    if (dirty) setConfirming(true);
    else setOpen(false);
  }
  function onSuccess(result: FormActionResult) {
    setOpen(false);
    setMessage(result.message);
  }
  return (
    <>
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        className={triggerClasses[variant]}
        title={title}
        aria-label={variant === 'edit' ? title : undefined}
        onClick={() => {
          setMessage(undefined);
          setOpen(true);
        }}
      >
        {variant === 'edit' ? <Pencil size={18} aria-hidden /> : label}
      </button>
      <Modal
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
            confirmNavigation: () => {
              setConfirming(false);
              setOpen(false);
            },
          }}
        />
      )}
      {message && (
        <span className={styles.feedback} role="status">
          {message}
        </span>
      )}
    </>
  );
}
