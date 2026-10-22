'use client';

import { type Product } from '../model/product';
import { formatSpec } from '@/shared/presentation/lib/format';
import { Droplets, Users, Waves } from 'lucide-react';

export function ProductHighlights({ product }: { product: Product }) {
  const highlights = [
    {
      label: 'Пользователи',
      value: formatSpec(product.users, 'человек'),
      Icon: Users,
    },
    {
      label: 'Производительность',
      value: formatSpec(product.capacity, 'м³/сутки'),
      Icon: Droplets,
    },
    { label: 'Тип отвода', value: formatSpec(product.drainage), Icon: Waves },
  ].filter((item) => item.value !== null);
  if (!highlights.length) return null;
  return (
    <dl className="product-highlights">
      {highlights.map(({ label, value, Icon }) => (
        <div key={label}>
          <dt>
            <Icon aria-hidden="true" />
            {label}
          </dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
