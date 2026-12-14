'use client';

import { ListFilter } from 'lucide-react';
import { useId, useRef, useState, type ReactNode } from 'react';
import { Modal } from '@/shared/presentation/components/Modal';
import { OfficeFilterForm, OfficeFilterSubmit } from './OfficeFilterForm';

export function OfficeFilterDrawer({
  action,
  count,
  initialOpen,
  formKey,
  hidden,
  children,
}: {
  action: string;
  count: number;
  initialOpen?: boolean;
  formKey: string;
  hidden: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(initialOpen ?? false);
  const close = () => setOpen(false);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="action-button action-secondary office-filter-trigger"
        aria-haspopup="dialog"
        aria-controls={id}
        onClick={() => setOpen(true)}
      >
        <ListFilter size={18} aria-hidden />
        {count ? `Фильтры (${count})` : 'Фильтры'}
      </button>
      <Modal
        returnFocusRef={trigger}
        id={id}
        open={open}
        onClose={close}
        title="Фильтры"
        showHeading
        className="office-filter-drawer"
      >
        <OfficeFilterForm
          key={formKey}
          action={action}
          className="office-filter-drawer-form"
          onApplied={close}
          preserveScroll
        >
          {hidden}
          <div className="office-filter-fields">{children}</div>
          <div className="office-filter-drawer-actions">
            <button
              type="button"
              className="action-button action-secondary"
              onClick={close}
            >
              Отмена
            </button>
            <OfficeFilterSubmit>Применить</OfficeFilterSubmit>
          </div>
        </OfficeFilterForm>
      </Modal>
    </>
  );
}
