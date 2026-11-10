'use client';

export function OfficeActionTrigger({
  id,
  label,
  secondary = false,
}: {
  id: string;
  label: string;
  secondary?: boolean;
}) {
  return (
    <button
      type="button"
      aria-controls={id}
      className={'office-button' + (secondary ? ' office-secondary' : '')}
      onClick={() => {
        const details = document.getElementById(id);
        if (!(details instanceof HTMLDetailsElement)) return;
        details.open = true;
        details.querySelector('summary')?.focus();
      }}
    >
      {label}
    </button>
  );
}
