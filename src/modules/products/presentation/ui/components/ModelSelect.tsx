'use client';

import { useCatalog } from '../hooks/useCatalog';
import type { ComponentProps } from 'react';

export function ModelSelect({
  emptyLabel = 'Без выбранной модели',
  ...props
}: ComponentProps<'select'> & { emptyLabel?: string }) {
  const products = useCatalog();
  return (
    <select {...props}>
      <option value="">{emptyLabel}</option>
      {products.map((product) => (
        <option key={product.slug} value={product.name}>
          {product.name}
        </option>
      ))}
    </select>
  );
}
