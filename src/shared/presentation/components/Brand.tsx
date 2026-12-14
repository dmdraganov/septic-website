'use client';
import styles from './brand.module.css';

import { Waves } from 'lucide-react';
import Link from 'next/link';
import { brandName } from '../data/company';

export { brandName };

export function BrandMark({ size }: { size?: number }) {
  return <Waves size={size} aria-hidden="true" />;
}

export function Brand() {
  return (
    <Link
      className={styles.brand}
      data-site-brand
      href="/"
      aria-label={brandName + ' — главная'}
    >
      <BrandMark />
      <span translate="no">{brandName}</span>
    </Link>
  );
}
