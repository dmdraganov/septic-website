import { Suspense, type ReactNode } from 'react';
import { SkeletonStatus } from './Skeleton';
import { unstable_rethrow } from 'next/navigation';
import { after } from 'next/server';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { ReloadDataNotice } from './ReloadDataNotice';

type Props<T> = {
  value: Promise<T>;
  children: (value: T) => ReactNode;
  fallback: ReactNode;
  label?: string | null;
  resetKey?: string;
  errorFallback?: ReactNode;
  errorOperation?: string;
};

/** Server-only: render resolved content without a streaming fallback. */
export async function ResolvedRegion<T>({
  value,
  children,
  errorFallback,
  errorOperation,
}: Pick<Props<T>, 'value' | 'children' | 'errorFallback' | 'errorOperation'>) {
  let resolved: T;
  try {
    resolved = await value;
  } catch (error) {
    unstable_rethrow(error);
    // React can forward console output during rendering to the browser in dev.
    after(() => {
      logUnexpectedError(errorOperation ?? 'ui.load_region', error);
    });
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
  errorOperation,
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
      <ResolvedRegion
        value={value}
        errorFallback={errorFallback}
        errorOperation={errorOperation}
      >
        {children}
      </ResolvedRegion>
    </Suspense>
  );
}
