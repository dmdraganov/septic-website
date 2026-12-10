import { LinesSkeleton } from '@/shared/presentation/components/DataSkeleton';
import styles from '../styles/catalog.module.css';

export function ProductGridSkeleton() {
  return (
    <div className={styles.productGrid} aria-hidden="true">
      {[1, 2, 3].map((item) => (
        <div
          className={`${styles.productCard} ${styles.productSkeleton}`}
          key={item}
        >
          <div className={styles.productPhoto} />
          <LinesSkeleton lines={5} />
        </div>
      ))}
    </div>
  );
}
