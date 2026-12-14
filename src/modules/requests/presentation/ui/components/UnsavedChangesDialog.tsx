import { Modal } from '@/shared/presentation/components/Modal';

interface UnsavedChangesDialogProps {
  open: boolean;
  onStay: () => void;
  onLeave: () => void;
}

export function UnsavedChangesDialog({
  open,
  onStay,
  onLeave,
}: UnsavedChangesDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onStay}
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
        <button type="button" className="button" onClick={onStay}>
          Остаться
        </button>
        <button type="button" className="button secondary" onClick={onLeave}>
          Уйти без отправки
        </button>
      </div>
    </Modal>
  );
}
