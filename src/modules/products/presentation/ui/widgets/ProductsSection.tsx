import { ResolvedRegion } from '@/shared/presentation/components/AsyncRegion';
import { ReloadDataNotice } from '@/shared/presentation/components/ReloadDataNotice';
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
        <ResolvedRegion
          value={productCatalogController.getAllProducts()}
          errorOperation="products.load_catalog"
          errorFallback={
            <ReloadDataNotice message="Не удалось загрузить каталог." />
          }
        >
          {(products) => <ProductsSectionContent products={products} />}
        </ResolvedRegion>
        <CatalogHelp />
      </div>
    </section>
  );
}
