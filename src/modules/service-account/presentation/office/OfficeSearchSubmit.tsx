import { LoaderCircle, Search } from 'lucide-react';

export function OfficeSearchSubmit({
  pending,
  label = 'Найти',
  pendingLabel = 'Ищем…',
  search = true,
  iconOnly = false,
}: {
  pending: boolean;
  label?: string;
  pendingLabel?: string;
  search?: boolean;
  iconOnly?: boolean;
}) {
  return (
    <button
      type="submit"
      className={
        iconOnly
          ? 'office-filter-search-submit'
          : 'action-button action-secondary'
      }
      aria-label={iconOnly ? (pending ? pendingLabel : label) : undefined}
      aria-disabled={pending}
      data-pending={pending || undefined}
    >
      <span className="action-submit-label">
        <span
          hidden={pending}
          className={search ? 'action-submit-pending' : undefined}
        >
          {search && <Search size={18} aria-hidden />}
          {!iconOnly && label}
        </span>
        <span hidden={!pending} className="action-submit-pending">
          <LoaderCircle size={18} className="loading-spinner" aria-hidden />
          {!iconOnly && pendingLabel}
        </span>
      </span>
    </button>
  );
}
