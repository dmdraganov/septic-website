'use client';

import { formatSpec } from '@/shared/presentation/lib/format';
import type { Product } from '@/modules/products/infra/models/product';
import { formatProductDischarge, formatProductUsers } from '../lib/format';

export function ProductCharacteristics({ product }: { product: Product }) {
  const specs = [
    ['Количество пользователей', formatProductUsers(product)],
    ['Производительность', formatSpec(product.performanceM3PerDay, 'м³/сутки')],
    ['Пиковый сброс', formatSpec(product.peakFlowL, 'л')],
    ['Тип отвода', formatProductDischarge(product)],
    ['Высота', formatSpec(product.heightMm, 'мм')],
    ['Ширина', formatSpec(product.widthMm, 'мм')],
    ['Длина', formatSpec(product.lengthMm, 'мм')],
    ['Вес', formatSpec(product.weightKg, 'кг')],
    [
      'Энергопотребление',
      formatSpec(product.energyConsumptionKwtPerDay, 'кВт·ч/сутки'),
    ],
    ['Глубина подвода трубы', formatSpec(product.depthInflowCm, 'см')],
  ];
  return (
    <section className="characteristics" aria-labelledby="specs-title">
      <h2 id="specs-title">Характеристики</h2>
      <dl className="spec-table">
        {specs.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value ?? 'Уточняется'}</dd>
          </div>
        ))}
      </dl>
      <div className="spec-notes">
        <p>
          <strong>Пиковый сброс</strong> — объём одновременного поступления
          стоков.
        </p>
        <p>
          <strong>{formatProductDischarge(product)} отвод</strong> —{' '}
          {product.dischargeType === 'gravity'
            ? 'вода движется за счёт уклона трубы.'
            : 'вода отводится с помощью насоса.'}
        </p>
        <p>
          Глубину подвода трубы и схему подключения уточним с учётом
          расположения канализации в доме и условий участка.
        </p>
      </div>
    </section>
  );
}
