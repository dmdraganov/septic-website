'use client';

import type { Product } from '@/modules/products/infra/models/product';
import { RequestButton } from '@/modules/requests/presentation/components/RequestButton';
import { formatPrice } from '@/shared/presentation/lib/format';
import { ProductHighlights } from '../components/ProductHighlights';

export function ProductOverview({ product }: { product: Product }) {
  return (
    <div className="product-overview">
      <h1>{product.name}</h1>
      {product.summary && <p className="intro">{product.summary}</p>}
      <ProductHighlights product={product} />
      <div className="product-purchase">
        <p className="price product-price">
          {formatPrice(Number(product.price))}
        </p>
        <p className="caption product-price-note">
          Оборудование, без доставки и монтажа
        </p>
        <RequestButton
          className="button wide"
          topic="Покупка септика"
          model={product.name}
        >
          Оставить заявку
        </RequestButton>
        <p className="caption overview-note">
          Проверим, подходит ли модель условиям вашего участка.
        </p>
      </div>
    </div>
  );
}
