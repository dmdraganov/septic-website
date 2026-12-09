import {
  Skeleton,
  SkeletonStatus,
} from '@/shared/presentation/components/Skeleton';
export function OfficeMarkdownSkeleton() {
  return (
    <div className="action-field office-markdown-field">
      <SkeletonStatus>Загружаем редактор документа…</SkeletonStatus>
      <span>Текст документа *</span>
      <small>До 100 000 символов.</small>
      <div
        aria-hidden="true"
        aria-busy="true"
        className="office-skeleton-lines"
      >
        <div className="office-skeleton-toolbar">
          {['w-20', 'w-24', 'w-28', 'w-20', 'w-11'].map((width, index) => (
            <Skeleton className={'h-11 ' + width} key={index} />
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
