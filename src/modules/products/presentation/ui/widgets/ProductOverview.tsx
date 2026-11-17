'use client';

import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';

import type { Product } from '@/modules/products/infra/models/product';
import { RequestButton } from '@/modules/requests/presentation/ui/components/RequestButton';
import { formatPrice } from '../lib/format';
import { ProductHighlights } from '../components/ProductHighlights';

export function ProductOverview({
  product,
  preview = false,
}: {
  product: Omit<Product, 'images'>;
  preview?: boolean;
}) {
  const Title = preview ? 'h2' : 'h1';
  return (
    <div className="product-overview">
      <Title className={preview ? 'product-preview-title' : undefined}>
        {product.name}
      </Title>
      {product.summary && <p className="intro">{product.summary}</p>}
      <ProductHighlights product={product} />
      <div className="product-purchase">
        <p className="price product-price">
          {formatPrice(Number(product.price))}
        </p>
        <p className="caption product-price-note">
          Оборудование, без доставки и монтажа
        </p>
        {preview ? (
          <span className="button wide">Оставить заявку</span>
        ) : (
          <RequestButton
            className="button wide"
            topicCode={REQUEST_TOPICS.purchase}
            productId={product.id}
          >
            Оставить заявку
          </RequestButton>
        )}
        <p className="caption overview-note">
          Проверим, подходит ли модель условиям вашего участка.
        </p>
      </div>
    </div>
  );
}
