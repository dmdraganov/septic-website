import {
  Skeleton,
  SkeletonStatus,
} from '@/shared/presentation/components/Skeleton';
export function OfficeMarkdownSkeleton() {
  return (
    <div className="office-skeleton office-skeleton-editor">
      <SkeletonStatus>Загружаем редактор документа…</SkeletonStatus>
      <p>Текст документа *</p>
      <div
        aria-hidden="true"
        aria-busy="true"
        className="office-skeleton-lines"
      >
        <div className="office-skeleton-toolbar">
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton className="h-11 w-11" key={index} />
          ))}
        </div>
        <div className="office-skeleton-editor-body">
          <Skeleton className="h-6 w-2/3" />
          {[0, 1, 2, 3, 4].map((index) => (
            <Skeleton
              className={index === 4 ? 'h-3 w-1/2' : 'h-3 w-full'}
              key={index}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
