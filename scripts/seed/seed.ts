import { loadEnvConfig } from '@next/env';
import { PRODUCTS } from './data/products';

loadEnvConfig(process.cwd());

async function seed() {
  const { productManagementRepository } =
    await import('@/modules/products/infra/product-management.repo');
  Promise.all(
    PRODUCTS.map((product) => productManagementRepository.create(product))
  );
}

seed();
