import { type Product } from '@/modules/products/infra/models/product';
import { mediaFilename } from '@/shared/domain/media/image';
import {
  formatPrice,
  formatSpec,
  formatProductDischarge,
  formatProductUsers,
} from '../lib/format';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { ProductImage } from './ProductImage';
import catalogStyles from '../styles/catalog.module.css';
import priceStyles from '../styles/price.module.css';

export function ProductCard({
  product,
  previewHref,
  previewImageSrc,
  from,
}: {
  product: Omit<Product, 'images'> & {
    images: Pick<Product['images'][number], 'path'>[];
  };
  previewHref?: string;
  previewImageSrc?: string;
  from?: string;
}) {
  const href =
    previewHref ??
    `/products/${product.slug}${from ? `?${new URLSearchParams({ from })}` : ''}`;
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
          <ProductImage
            sizes="auto, (max-width: 623px) calc(100vw - 66px), (max-width: 767px) calc(50vw - 58px), (max-width: 959px) calc(50vw - 86px), 334px"
            src={imageSrc}
            alt=""
          />
        ) : (
          <span className="caption">Фото готовится</span>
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
        <p className="caption">Оборудование, без доставки и монтажа</p>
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
