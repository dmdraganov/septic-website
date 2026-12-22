import Image from 'next/image';
import { OfficeSummary } from '@/modules/service-account/presentation/office/OfficeSummary';
import type { ReactNode } from 'react';
import type { officeProduct } from '../../application/management/office-catalog';
import { mediaFilename } from '@/shared/domain/media/image';
import {
  formatPrice,
  formatProductDischarge,
  formatSpec,
} from '../ui/lib/format';
import styles from './product-editor.module.css';

type Snapshot = NonNullable<Awaited<ReturnType<typeof officeProduct>>>;
type Photo = Snapshot['images'][number];

export const specGroups = [
  [
    'Габариты',
    [
      ['heightMm', 'Высота, мм'],
      ['widthMm', 'Ширина, мм'],
      ['lengthMm', 'Длина, мм'],
      ['weightKg', 'Масса, кг'],
    ],
  ],
  [
    'Нагрузка и производительность',
    [
      ['usersMin', 'Мин. пользователей, чел.'],
      ['usersMax', 'Макс. пользователей, чел.'],
      ['performanceM3PerDay', 'Производительность, м³/сут'],
      ['peakFlowL', 'Залповый сброс, л'],
    ],
  ],
  [
    'Подключение и расход энергии',
    [
      ['depthInflowCm', 'Глубина подвода, см'],
      ['energyConsumptionKwtPerDay', 'Энергопотребление, кВт·ч/сут'],
    ],
  ],
] as const;

function photo(image?: Photo) {
  if (!image) return null;
  if (!mediaFilename('products', image.path)) return 'Фото недоступно';
  return (
    <figure className="office-product-comparison-cover">
      <Image
        src={'/api/admin' + image.path}
        alt={image.alt || 'Фото модели'}
        width={144}
        height={108}
        unoptimized
      />
      {image.alt && <figcaption>{image.alt}</figcaption>}
    </figure>
  );
}

function samePhoto(a?: Photo, b?: Photo) {
  return a?.path === b?.path && (a?.alt ?? '') === (b?.alt ?? '');
}

function gallery(images: Photo[]) {
  return images.length ? (
    <ol className={styles.photos}>
      {images.map((image, index) => (
        <li key={image.path}>
          №{index + 2}
          {photo(image)}
        </li>
      ))}
    </ol>
  ) : null;
}

function changes(
  { product, data, publishedImages, images }: Snapshot,
  card: boolean
) {
  const rows: {
    label: string;
    before: ReactNode;
    after: ReactNode;
    long: boolean;
  }[] = [];
  function add(
    label: string,
    before: ReactNode,
    after: ReactNode,
    long = false
  ) {
    if ((before ?? '') !== (after ?? ''))
      rows.push({ label, before, after, long });
  }
  if (!samePhoto(publishedImages[0], images[0]))
    add('Обложка', photo(publishedImages[0]), photo(images[0]));
  add(
    'Цена',
    formatPrice(Number(product.price)),
    formatPrice(Number(data.price))
  );
  add('Краткое описание', product.summary, data.summary);
  if (card) return rows;
  add('Название', product.name, data.name);
  add('Полное описание', product.description, data.description, true);
  for (const [, fields] of specGroups) {
    for (const [field, label] of fields)
      add(label, formatSpec(product[field]), formatSpec(data[field]));
  }
  add(
    'Отвод воды',
    formatProductDischarge(product),
    formatProductDischarge(data)
  );
  const before = publishedImages.slice(1);
  const after = images.slice(1);
  if (
    before.length !== after.length ||
    before.some((image, i) => !samePhoto(image, after[i]))
  ) {
    add('Остальные фото и порядок', gallery(before), gallery(after));
  }
  return rows;
}

export function OfficeProductComparison({
  current,
  card = false,
}: {
  current: Snapshot;
  card?: boolean;
}) {
  if (!current.draft) return null;
  if (!current.product.publishedAt)
    return card ? null : <p>Новая модель. Это будет первая публикация.</p>;
  const rows = changes(current, card);
  if (!rows.length)
    return card ? null : (
      <p>Сохранённый черновик совпадает с последней публикацией.</p>
    );
  const count = rows.length;
  const heading = current.product.deletedAt
    ? 'Сохранённый черновик и версия в архиве'
    : 'Сохранённый черновик и версия на сайте';
  const content = (
    <div className={styles.comparison}>
      <strong>{heading}</strong>
      {rows.map(({ label, before, after, long }) => {
        const status = !before ? 'Добавлено' : !after ? 'Удалено' : undefined;
        const title = status ? (
          <span className="inline-meta">
            <span>{label}</span>
            <span className="caption">{status}</span>
          </span>
        ) : (
          label
        );
        const values = (
          <dl className={styles.values}>
            <div>
              <dt>Было</dt>
              <dd>{before || 'Нет'}</dd>
            </div>
            <div>
              <dt>Стало</dt>
              <dd>{after || 'Нет'}</dd>
            </div>
          </dl>
        );
        return long ? (
          <details key={label}>
            <OfficeSummary>{title}</OfficeSummary>
            {values}
          </details>
        ) : (
          <div key={label}>
            <strong>{title}</strong>
            {values}
          </div>
        );
      })}
    </div>
  );
  return card ? (
    content
  ) : (
    <details className={styles.disclosure}>
      <OfficeSummary>
        {count === 1
          ? 'Изменено 1 поле'
          : `Изменено ${count} ${count < 5 ? 'поля' : 'полей'}`}
      </OfficeSummary>
      {content}
    </details>
  );
}
