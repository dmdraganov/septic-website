import { Suspense } from 'react';
import { SkeletonStatus } from '@/shared/presentation/components/Skeleton';
import { ProductsSectionHeading } from './ProductsSectionHeading';
import { ProductsSectionSkeleton } from './ProductsSectionSkeleton';
import { CatalogHelp } from './CatalogHelp';
import { productCatalogController } from '../../controllers/catalog.controller';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { ReloadDataNotice } from '@/shared/presentation/components/ReloadDataNotice';
import { ProductsSectionContent } from './ProductsSectionContent';

async function ProductsData() {
  const products = await productCatalogController
    .getAllProducts()
    .catch((error: unknown) => {
      logUnexpectedError('catalog.load_public_list', error);
      return null;
    });
  if (!products)
    return <ReloadDataNotice message="Каталог временно недоступен." />;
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
