'use client';

import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import Link from 'next/link';
import { useLayoutEffect, useRef } from 'react';
import type { Product } from '@/modules/products/infra/models/product';
import { RequestButton } from '@/modules/requests/presentation/ui/components/RequestButton';
import { formatPrice } from '../lib/format';
import { ProductHighlights } from '../components/ProductHighlights';
import productDetailsStyles from '../styles/product-details.module.css';
import priceStyles from '../styles/price.module.css';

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
    <div className={productDetailsStyles.productOverview}>
      <Title className={preview ? 'product-preview-title' : undefined}>
        {product.name}
      </Title>
      {product.summary && <p className="intro">{product.summary}</p>}
      <ProductHighlights product={product} />
      <div className={productDetailsStyles.productPurchase}>
        <div
          ref={preview ? undefined : purchaseBar}
          data-product-purchase-bar={preview ? undefined : true}
          className={
            preview
              ? productDetailsStyles.productPurchaseAction
              : `${productDetailsStyles.productPurchaseAction} ${productDetailsStyles.productPurchaseBar}`
          }
        >
          <p
            className={`${priceStyles.price} ${productDetailsStyles.productPrice}`}
          >
            {formatPrice(Number(product.price))}
          </p>
          <p className={`caption ${productDetailsStyles.productPriceNote}`}>
            Оборудование, без доставки и монтажа
          </p>
          {preview ? (
            <span
              className={`button wide ${productDetailsStyles.productPreviewButton}`}
            >
              Оставить заявку
            </span>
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
        {!preview && (
          <Link
            href="/services#installation"
            className={productDetailsStyles.installationLink}
          >
            Как рассчитывается монтаж
          </Link>
        )}
      </div>
    </div>
  );
}
