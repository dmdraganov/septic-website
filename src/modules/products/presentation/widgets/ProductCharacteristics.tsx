'use client';

import { formatSpec } from '@/shared/presentation/lib/format';
import type { Product } from '../model/product';

export function ProductCharacteristics({ product }: { product: Product }) {
  const specs = [
    ['Количество пользователей', formatSpec(product.users, 'человек')],
    ['Производительность', formatSpec(product.capacity, 'м³/сутки')],
    ['Пиковый сброс', formatSpec(product.peak, 'л')],
    ['Тип отвода', formatSpec(product.drainage)],
    ['Высота', formatSpec(product.height, 'мм')],
    ['Ширина', formatSpec(product.width, 'мм')],
    ['Длина', formatSpec(product.length, 'мм')],
    ['Вес', formatSpec(product.weight, 'кг')],
    ['Энергопотребление', formatSpec(product.energy, 'кВт·ч/сутки')],
    ['Глубина подвода трубы', formatSpec(product.pipe, 'мм')],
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
        {formatSpec(product.drainage) ? (
          <p>
            <strong>{product.drainage} отвод</strong> —{' '}
            {product.drainage === 'Самотёчный'
              ? 'вода движется за счёт уклона трубы.'
              : 'вода отводится с помощью насоса.'}
          </p>
        ) : null}
        <p>
          Глубину подвода трубы и схему подключения уточним с учётом
          расположения канализации в доме и условий участка.
        </p>
      </div>
    </section>
  );
}
