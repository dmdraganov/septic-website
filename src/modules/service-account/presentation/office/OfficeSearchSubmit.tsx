import { LoaderCircle, Search } from 'lucide-react';

export function OfficeSearchSubmit({
  pending,
  label = 'Найти',
  pendingLabel = 'Ищем…',
  search = true,
}: {
  pending: boolean;
  label?: string;
  pendingLabel?: string;
  search?: boolean;
}) {
  return (
    <button
      type="submit"
      className="action-button action-secondary"
      aria-disabled={pending}
      data-pending={pending || undefined}
    >
      <span className="action-submit-label">
        <span
          hidden={pending}
          className={search ? 'action-submit-pending' : undefined}
        >
          {search && <Search size={18} aria-hidden />}
          {label}
        </span>
        <span hidden={!pending} className="action-submit-pending">
          <LoaderCircle size={18} className="loading-spinner" aria-hidden />
          {pendingLabel}
        </span>
      </span>
    </button>
  );
}
