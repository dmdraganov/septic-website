'use client';

import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import { useLayoutEffect, useRef } from 'react';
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
  const purchaseBar = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const bar = purchaseBar.current;
    if (!bar) return;

    const root = document.documentElement;
    const property = '--product-purchase-height';
    const updateHeight = () =>
      root.style.setProperty(
        property,
        `${bar.getBoundingClientRect().height}px`
      );
    const observer = new ResizeObserver(updateHeight);
    observer.observe(bar, { box: 'border-box' });
    updateHeight();
    return () => {
      observer.disconnect();
      root.style.removeProperty(property);
    };
  }, [preview]);

  return (
    <div className="product-overview">
      <Title className={preview ? 'product-preview-title' : undefined}>
        {product.name}
      </Title>
      {product.summary && <p className="intro">{product.summary}</p>}
      <ProductHighlights product={product} />
      <div className="product-purchase">
        <div
          ref={preview ? undefined : purchaseBar}
          className={
            preview
              ? 'product-purchase-action'
              : 'product-purchase-action product-purchase-bar'
          }
        >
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
        </div>
        <p className="caption overview-note">
          Проверим, подходит ли модель условиям вашего участка.
        </p>
      </div>
    </div>
  );
}
