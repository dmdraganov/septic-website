'use client';

import type { Product } from '../model/product';
import { EnquiryButton } from '@/modules/requests/presentation/components/EnquiryButton';
import { formatPrice } from '@/shared/presentation/lib/format';
import { ProductHighlights } from '../components/ProductHighlights';

export function ProductOverview({ product }: { product: Product }) {
  return (
    <div className="product-overview">
      <h1>{product.name}</h1>
      <p className="intro">{product.summary}</p>
      <ProductHighlights product={product} />
      <div className="product-purchase">
        <p className="price product-price">{formatPrice(product.price)}</p>
        <p className="caption product-price-note">
          Оборудование, без доставки и монтажа
        </p>
        <EnquiryButton
          className="button wide"
          topic="Покупка септика"
          model={product.name}
        >
          Оставить заявку
        </EnquiryButton>
        <p className="caption overview-note">
          Проверим, подходит ли модель условиям вашего участка.
        </p>
      </div>
    </div>
  );
}
