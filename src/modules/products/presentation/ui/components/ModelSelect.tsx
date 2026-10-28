'use client';

import { useCatalog } from '../hooks/useCatalog';
import type { ComponentProps } from 'react';

export function ModelSelect({
  emptyLabel = 'Без выбранной модели',
  valueKey = 'name',
  ...props
}: ComponentProps<'select'> & {
  emptyLabel?: string;
  valueKey?: 'name' | 'id';
}) {
  const products = useCatalog();
  return (
    <select {...props}>
      <option value="">{emptyLabel}</option>
      {products.map((product) => (
        <option key={product.id} value={product[valueKey]}>
          {product.name}
        </option>
      ))}
    </select>
  );
}
