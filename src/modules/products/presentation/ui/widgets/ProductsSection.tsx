import { Suspense } from 'react';
import { SkeletonStatus } from '@/shared/presentation/components/Skeleton';
import { ProductsSectionHeading } from './ProductsSectionHeading';
import { ProductsSectionSkeleton } from './ProductsSectionSkeleton';
import { CatalogHelp } from './CatalogHelp';
import { productCatalogController } from '../../controllers/catalog.controller';
import { ProductsSectionContent } from './ProductsSectionContent';

async function ProductsData() {
  const products = await productCatalogController.getAllProducts();
  return <ProductsSectionContent products={products} />;
}

export function ProductsSection() {
  return (
    <section
      className="section products-section"
      id="products"
      aria-labelledby="products-title"
    >
      <div className="container">
        <ProductsSectionHeading />
        <Suspense
          fallback={
            <>
              <SkeletonStatus>Загружаем каталог…</SkeletonStatus>
              <ProductsSectionSkeleton />
            </>
          }
        >
          <ProductsData />
        </Suspense>
        <CatalogHelp />
      </div>
    </section>
  );
}
