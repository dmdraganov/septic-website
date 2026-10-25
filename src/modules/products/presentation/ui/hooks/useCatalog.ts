'use client';

import { useContext } from 'react';
import { CatalogContext } from '../model/catalog-context';

export function useCatalog() {
  const products = useContext(CatalogContext);
  if (!products) throw new Error('CatalogProvider is required');
  return products;
}
