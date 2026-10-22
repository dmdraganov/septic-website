import { availableProducts } from '../data/products';
import type { ComponentProps } from 'react';

export function ModelSelect({
  emptyLabel = 'Без выбранной модели',
  ...props
}: ComponentProps<'select'> & { emptyLabel?: string }) {
  return (
    <select {...props}>
      <option value="">{emptyLabel}</option>
      {availableProducts.map((product) => (
        <option key={product.slug} value={product.name}>
          {product.name}
        </option>
      ))}
    </select>
  );
}
