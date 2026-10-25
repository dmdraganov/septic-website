'use client';

import type { ReactNode } from 'react';
import { CatalogContext } from '../model/catalog-context';
import type { Product } from '@/modules/products/infra/models/product';

export function CatalogProvider({
  products,
  children,
}: {
  products: Product[];
  children: ReactNode;
}) {
  return (
    <CatalogContext.Provider value={products}>
      {children}
    </CatalogContext.Provider>
  );
}
