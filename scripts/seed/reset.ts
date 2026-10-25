import { loadEnvConfig } from '@next/env';
import { PRODUCTS } from './data/products';

loadEnvConfig(process.cwd());

async function reset() {
  const { productManagementRepository } =
    await import('@/modules/products/infra/product-management.repo');
  const { productCatalogRepository } =
    await import('@/modules/products/infra/product-catalog.repo');

  Promise.all(
    PRODUCTS.map(async (product) => {
      const result = await productCatalogRepository.findBySlug(product.slug);
      if (!result) return;
      productManagementRepository.delete(result.id);
    })
  );
}

reset();
