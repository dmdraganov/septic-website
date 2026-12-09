import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { Skeleton } from '@/shared/presentation/components/Skeleton';

export function OfficeCountSkeleton() {
  return <Skeleton className="office-count-placeholder" />;
}

export function OfficeListCount({
  value,
  resetKey,
}: {
  value: Promise<{ total: number } | null>;
  resetKey?: string;
}) {
  return (
    <AsyncRegion
      value={value}
      resetKey={resetKey}
      fallback={<OfficeCountSkeleton />}
      errorFallback={<span aria-label="Данные недоступны">—</span>}
      label={null}
    >
      {(result) => result?.total ?? '—'}
    </AsyncRegion>
  );
}
