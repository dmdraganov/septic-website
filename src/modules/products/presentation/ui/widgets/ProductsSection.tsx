import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { ReloadDataNotice } from '@/shared/presentation/components/ReloadDataNotice';
import { ProductsSectionHeading } from './ProductsSectionHeading';
import { ProductsSectionSkeleton } from './ProductsSectionSkeleton';
import { CatalogHelp } from './CatalogHelp';
import { productCatalogController } from '../../controllers/catalog.controller';
import { ProductsSectionContent } from './ProductsSectionContent';
import catalogStyles from '../styles/catalog.module.css';

export function ProductsSection() {
  return (
    <section
      className={`section ${catalogStyles.productsSection}`}
      id="products"
      aria-labelledby="products-title"
    >
      <div className="container">
        <ProductsSectionHeading />
        <AsyncRegion
          value={productCatalogController.getAllProducts()}
          label="Загружаем каталог…"
          fallback={<ProductsSectionSkeleton />}
          errorOperation="products.load_catalog"
          errorFallback={
            <ReloadDataNotice message="Не удалось загрузить каталог." />
          }
        >
          {(products) => <ProductsSectionContent products={products} />}
        </AsyncRegion>
        <CatalogHelp />
      </div>
    </section>
  );
}
