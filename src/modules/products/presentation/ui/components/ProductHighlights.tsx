'use client';

import { type Product } from '@/modules/products/infra/models/product';
import {
  formatSpec,
  formatProductDischarge,
  formatProductUsers,
} from '../lib/format';
import { Droplets, Users, Waves } from 'lucide-react';

export function ProductHighlights({
  product,
}: {
  product: Omit<Product, 'images'>;
}) {
  const highlights = [
    {
      label: 'Пользователи',
      value: formatProductUsers(product),
      Icon: Users,
    },
    {
      label: 'Производительность',
      value: formatSpec(product.performanceM3PerDay, 'м³/сутки'),
      Icon: Droplets,
    },
    {
      label: 'Тип отвода',
      value: formatProductDischarge(product),
      Icon: Waves,
    },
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
