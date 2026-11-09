import { productCatalogRepository } from '../../infra/product-catalog.repo';
import type { FindProductOptions } from '../../infra/product-query';

export async function getAllProducts(options?: FindProductOptions) {
  return productCatalogRepository.findAll(options);
}
