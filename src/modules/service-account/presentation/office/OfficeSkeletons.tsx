import { Skeleton } from '@/shared/presentation/components/Skeleton';
import type { ReactNode } from 'react';

export function OfficeCountSkeleton() {
  return <Skeleton className="office-count-placeholder" />;
}

export function OfficeRegionLoading({
  children = 'Загружаем данные…',
}: {
  children?: ReactNode;
}) {
  return (
    <p className="office-empty" aria-hidden="true">
      {children}
    </p>
  );
}

export function OfficeListSkeleton({
  rows = 2,
  action = false,
}: {
  rows?: number;
  action?: boolean;
}) {
  return (
    <ul className="office-detail-list" aria-hidden="true">
      {Array.from({ length: rows }, (_, index) => (
        <li key={index}>
          <div className="office-list-placeholder">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-3 w-32" />
          </div>
          {action && <Skeleton className="h-11 w-24 shrink-0" />}
        </li>
      ))}
    </ul>
  );
}

export function OfficeDefinitionSkeleton({ labels }: { labels: string[] }) {
  return (
    <dl className="office-definition" aria-hidden="true">
      {labels.map((label) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd className="office-definition-placeholder">
            <Skeleton className="h-3 w-28" />
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function OfficeChartSkeleton() {
  return (
    <>
      <div
        className="office-tabs office-chart-placeholder-tabs"
        aria-hidden="true"
      >
        <Skeleton className="h-4 w-14" />
        <Skeleton className="h-4 w-16" />
      </div>
      <Skeleton className="office-chart w-full" />
    </>
  );
}
