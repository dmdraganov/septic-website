import { productCatalogController } from '../../controllers/catalog.controller';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { ReloadSection } from '@/shared/presentation/components/ReloadSection';
import { ProductsSectionContent } from './ProductsSectionContent';

export async function ProductsSection() {
  const products = await productCatalogController
    .getAllProducts()
    .catch((error: unknown) => {
      logUnexpectedError('catalog.load_public_list', error);
      return null;
    });
  if (!products)
    return (
      <ReloadSection id="products" message="Каталог временно недоступен." />
    );
  return <ProductsSectionContent products={products} />;
}
