'use client';

import type { Product } from '@/modules/products/infra/models/product';
import { createContext } from 'react';

export const CatalogContext = createContext<Product[] | null>(null);
