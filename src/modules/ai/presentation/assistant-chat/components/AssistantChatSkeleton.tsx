import {
  Skeleton,
  SkeletonStatus,
} from '@/shared/presentation/components/Skeleton';
import composerStyles from '../styles/composer.module.css';
import historyStyles from '../styles/history.module.css';

export function AssistantChatSkeleton() {
  return (
    <>
      <SkeletonStatus>Загружаем чат…</SkeletonStatus>
      <div className={historyStyles.assistantChatHistory} aria-hidden="true">
        <Skeleton className="mb-3 h-5 w-56" />
        <Skeleton className="mb-1.5 h-3 w-full max-w-96" />
        <Skeleton className="mb-4 h-3 w-2/3 max-w-64" />
        <div className="grid gap-1">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
      <footer className={composerStyles.assistantChatFooter} aria-hidden="true">
        <Skeleton className="mb-1 h-5 w-24" />
        <Skeleton className="h-[52px] w-full" />
        <Skeleton className="mt-3 mb-3 ml-auto h-5 w-16" />
      </footer>
    </>
  );
}
