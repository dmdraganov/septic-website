'use client';

import { Waves } from 'lucide-react';
import Link from 'next/link';

export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="Септима — главная">
      <Waves aria-hidden="true" />
      <span translate="no">Септима</span>
    </Link>
  );
}
