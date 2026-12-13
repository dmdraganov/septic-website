import { Skeleton } from '@/shared/presentation/components/Skeleton';
import styles from './service-dashboard.module.css';
export function AccountListSkeleton() {
  return (
    <ul className={styles.list}>
      {[0, 1].map((index) => (
        <li key={index}>
          <div className={styles.recordHeader}>
            <Skeleton className="h-5 w-[min(55%,12rem)]" />
            <Skeleton className="h-5 w-[min(30%,5rem)]" />
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3">
            <Skeleton className="h-3 w-[min(90%,24rem)]" />
            <Skeleton className="h-3 w-[min(60%,16rem)]" />
          </div>
        </li>
      ))}
    </ul>
  );
}
