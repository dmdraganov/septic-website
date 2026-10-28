import { loadEnvConfig } from '@next/env';
import { PRODUCTS } from './data/products';

loadEnvConfig(process.cwd());

async function seed() {
  const { db } = await import('@/shared/infra/db/db');
  const { seedRequestData } = await import('./request-data');
  const { productManagementRepository } =
    await import('@/modules/products/infra/product-management.repo');
  const { productImageRepository } =
    await import('@/modules/products/infra/image.repo');
  try {
    await db.transaction(seedRequestData);
    await Promise.all(
      PRODUCTS.map(async (product) => {
        const [savedProduct] =
          await productManagementRepository.create(product);
        if (!savedProduct) {
          throw new Error(`Failed to create product ${product.slug}`);
        }
        await productImageRepository.createMany(
          product.images.map((image) => ({
            productId: savedProduct.id,
            ...image,
          }))
        );
      })
    );
  } finally {
    await db.$client.end();
  }
}

seed().catch(() => {
  console.error('Failed to seed database');
  process.exitCode = 1;
});
