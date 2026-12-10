import type { CatalogQuery } from '../../../domain/public-catalog';
import { formatPrice, formatProductDischarge } from './format';

export function catalogFilterGroups(query: CatalogQuery) {
  const { q, users, discharge, minPrice, maxPrice } = query;
  return [
    { name: 'q', label: 'Поиск', value: q },
    { name: 'users', label: 'Пользователи', value: users },
    {
      name: 'discharge',
      label: 'Отвод',
      value: discharge && formatProductDischarge({ dischargeType: discharge }),
    },
    {
      name: 'minPrice',
      related: ['maxPrice'],
      label: 'Цена',
      value: [
        minPrice && `от ${formatPrice(Number(minPrice))}`,
        maxPrice && `до ${formatPrice(Number(maxPrice))}`,
      ]
        .filter(Boolean)
        .join(' '),
    },
  ] as const;
}
