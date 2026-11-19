'use client';
import type { Product } from '@/modules/products/infra/models/product';
import { RequestButton } from '@/modules/requests/presentation/ui/components/RequestButton';
import { ProductCard } from '../components/ProductCard';
export function ProductsSectionContent({ products }: { products: Product[] }) {
  return (
    <>
      {products.length ? (
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      ) : (
        <div className="empty-catalog">
          <h3>Подбор оборудования</h3>
          <p>Поможем найти решение для вашего участка.</p>
          <RequestButton arrow={false} />
        </div>
      )}
    </>
  );
}
