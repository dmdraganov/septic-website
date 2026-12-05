'use client';

import { type Product } from '@/modules/products/infra/models/product';
import { mediaFilename } from '@/shared/domain/media/image';
import {
  formatPrice,
  formatSpec,
  formatProductDischarge,
  formatProductUsers,
} from '../lib/format';
import { ArrowRight } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import catalogStyles from '../styles/catalog.module.css';
import priceStyles from '../styles/price.module.css';

export function ProductCard({
  product,
  previewHref,
  previewImageSrc,
}: {
  product: Omit<Product, 'images'> & {
    images: Pick<Product['images'][number], 'path'>[];
  };
  previewHref?: string;
  previewImageSrc?: string;
}) {
  const href = previewHref ?? `/products/${product.slug}`;
  const users = formatProductUsers(product);
  const capacity = formatSpec(product.performanceM3PerDay, 'м³/сутки');
  const drainage = formatProductDischarge(product);
  const imageSrc =
    previewImageSrc ??
    product.images.find(({ path }) => mediaFilename('products', path))?.path;
  return (
    <article className={catalogStyles.productCard}>
      <Link
        className={catalogStyles.productPhoto}
        href={href}
        tabIndex={-1}
        aria-hidden="true"
      >
        {imageSrc ? (
          <Image
            sizes="(max-width: 767px) 100vw, 50vw"
            src={imageSrc}
            unoptimized
            alt=""
            loading="lazy"
            width={1200}
            height={1200}
          />
        ) : (
          <span className="caption">Фото скоро появится</span>
        )}
      </Link>
      <div className="product-card-lead">
        <h3>
          <Link href={href}>{product.name}</Link>
        </h3>
        {users ? (
          <p className={catalogStyles.productUsers}>Для {users}</p>
        ) : null}
        {capacity || drainage ? (
          <dl className={catalogStyles.cardSpecs}>
            {capacity ? (
              <div>
                <dt>Производительность</dt>
                <dd>{capacity}</dd>
              </div>
            ) : null}
            {drainage ? (
              <div>
                <dt>Отвод</dt>
                <dd>{drainage}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}
      </div>
      {product.summary && (
        <p className={catalogStyles.productSummary}>{product.summary}</p>
      )}
      <div className={catalogStyles.cardBottom}>
        <p className={priceStyles.price}>
          {formatPrice(Number(product.price))}
        </p>
        <p className="caption">Оборудование, без монтажа</p>
        <Link
          className="button secondary wide"
          href={href}
          aria-label={`Подробнее о ${product.name}`}
        >
          Подробнее
          <ArrowRight size={20} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
