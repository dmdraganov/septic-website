'use client';

import { type Product } from '../model/product';
import { images } from '@/shared/presentation/data/images';
import { formatPrice, formatSpec } from '@/shared/presentation/lib/format';
import { ArrowRight, Droplets } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

export function ProductCard({ product }: { product: Product }) {
  const href = `/products/${product.slug}`;
  const users = formatSpec(product.users, 'человек');
  const capacity = formatSpec(product.capacity, 'м³/сутки');
  const drainage = formatSpec(product.drainage);
  return (
    <article className="product-card">
      <Link
        className="product-photo"
        href={href}
        tabIndex={-1}
        aria-hidden="true"
      >
        <Image
          sizes="(max-width: 767px) 100vw, 50vw"
          src={images.product}
          alt=""
          loading="lazy"
          width={1200}
          height={1200}
        />
      </Link>
      <div className="product-card-content">
        <h3>
          <Link href={href}>{product.name}</Link>
        </h3>
        {users ? <p className="product-users">Для {users}</p> : null}
        <p className="product-summary">{product.summary}</p>
        {capacity || drainage ? (
          <dl className="card-specs">
            {capacity ? (
              <div>
                <dt className="sr-only">Производительность</dt>
                <dd>
                  <Droplets size={20} aria-hidden="true" />
                  {capacity}
                </dd>
              </div>
            ) : null}
            {drainage ? (
              <div>
                <dt className="sr-only">Тип отвода</dt>
                <dd>{drainage}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}
        <div className="card-bottom">
          <p className="price">{formatPrice(product.price)}</p>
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
      </div>
    </article>
  );
}
