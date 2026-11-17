'use client';

import type { ReactNode } from 'react';
import { CatalogContext, type CatalogOption } from '../model/catalog-context';

export function CatalogProvider({
  products,
  children,
}: {
  products: CatalogOption[];
  children: ReactNode;
}) {
  return (
    <CatalogContext.Provider value={products}>
      {children}
    </CatalogContext.Provider>
  );
}
