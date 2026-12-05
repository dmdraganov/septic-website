'use client';

import {
  formatSpec,
  formatProductDischarge,
  formatProductUsers,
} from '../lib/format';
import type { Product } from '@/modules/products/infra/models/product';
import productDetailsStyles from '../styles/product-details.module.css';

export function ProductCharacteristics({
  product,
}: {
  product: Omit<Product, 'images'>;
}) {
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
    <section
      className={productDetailsStyles.characteristics}
      aria-labelledby="specs-title"
    >
      <h2 id="specs-title">Характеристики</h2>
      <dl className={productDetailsStyles.specTable}>
        {specs.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value ?? 'Уточняется'}</dd>
          </div>
        ))}
      </dl>
      <div className={productDetailsStyles.specNotes}>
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
