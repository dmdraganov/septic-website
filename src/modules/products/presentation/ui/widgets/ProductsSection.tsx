import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { ReloadDataNotice } from '@/shared/presentation/components/ReloadDataNotice';
import { LinesSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { ProductsSectionHeading } from './ProductsSectionHeading';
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
          fallback={
            <div className={catalogStyles.productGrid} aria-hidden="true">
              {[1, 2, 3].map((item) => (
                <div
                  className={`${catalogStyles.productCard} ${catalogStyles.productSkeleton}`}
                  key={item}
                >
                  <div className={catalogStyles.productPhoto} />
                  <LinesSkeleton lines={5} />
                </div>
              ))}
            </div>
          }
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
