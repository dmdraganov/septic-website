import { Skeleton } from '@/shared/presentation/components/Skeleton';

export default function OfficeLoading() {
  return (
    <div className="office-stack" role="status">
      <Skeleton className="h-9 w-64" />
      <p className="office-muted">Открываем раздел…</p>
    </div>
  );
}
