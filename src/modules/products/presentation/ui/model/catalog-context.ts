'use client';

import type { Product } from '@/modules/products/infra/models/product';
import { createContext } from 'react';

export type CatalogOption = Pick<Product, 'id' | 'slug' | 'name'>;

export const CatalogContext = createContext<CatalogOption[] | null>(null);
