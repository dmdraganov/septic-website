import { Suspense, type ReactNode } from 'react';
import { SkeletonStatus } from './Skeleton';
import { unstable_rethrow } from 'next/navigation';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { ReloadDataNotice } from './ReloadDataNotice';

type Props<T> = {
  value: Promise<T>;
  children: (value: T) => ReactNode;
  fallback: ReactNode;
  label?: string | null;
  resetKey?: string;
  errorFallback?: ReactNode;
};

async function Resolved<T>({
  value,
  children,
  errorFallback,
}: Pick<Props<T>, 'value' | 'children' | 'errorFallback'>) {
  let resolved: T;
  try {
    resolved = await value;
  } catch (error) {
    unstable_rethrow(error);
    logUnexpectedError('ui.load_region', error);
    return errorFallback === undefined ? (
      <ReloadDataNotice message="Не удалось загрузить данные." />
    ) : (
      errorFallback
    );
  }
  return children(resolved);
}

/** Server-only: share a started promise between independently streamed slots. */
export function AsyncRegion<T>({
  value,
  children,
  fallback,
  label = 'Загружаем данные…',
  resetKey,
  errorFallback,
}: Props<T>) {
  return (
    <Suspense
      key={resetKey}
      fallback={
        <>
          {label && <SkeletonStatus>{label}</SkeletonStatus>}
          {fallback}
        </>
      }
    >
      <Resolved value={value} errorFallback={errorFallback}>
        {children}
      </Resolved>
    </Suspense>
  );
}
