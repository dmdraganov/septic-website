import { Skeleton } from './Skeleton';

export function LinesSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="data-skeleton-lines" aria-hidden="true">
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          className={index === lines - 1 ? 'h-3 w-3/5' : 'h-3 w-full'}
          key={index}
        />
      ))}
    </div>
  );
}

export function FieldSkeleton({
  label,
  name,
  value = '',
  multiline = false,
}: {
  label: string;
  name?: string;
  value?: string | number;
  multiline?: boolean;
}) {
  return (
    <div className="action-field">
      <span className="action-label">{label}</span>
      {name && <input type="hidden" name={name} value={value} />}
      <Skeleton className={multiline ? 'h-30 w-full' : 'h-12 w-full'} />
    </div>
  );
}
