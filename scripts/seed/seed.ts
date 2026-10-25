import { loadEnvConfig } from '@next/env';
import { PRODUCTS } from './data/products';

loadEnvConfig(process.cwd());

async function seed() {
  const { productManagementRepository } =
    await import('@/modules/products/infra/product-management.repo');
  const { productImageRepository } =
    await import('@/modules/products/infra/image.repo');
  Promise.all(
    PRODUCTS.map(async (product) => {
      const [savedProduct] = await productManagementRepository.create(product);
      if (!savedProduct) {
        throw new Error(`Failed to create product ${product.slug}`);
      }
      productImageRepository.createMany(
        product.images.map((image) => ({
          productId: savedProduct.id,
          ...image,
        }))
      );
    })
  );
}

seed();
