import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './office-summary.module.css';

export function OfficeSummary({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <summary className={`${styles.summary} ${className}`}>
      {children}
      <ChevronDown size={18} aria-hidden />
    </summary>
  );
}
