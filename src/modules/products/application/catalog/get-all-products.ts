import { productCatalogRepository } from '../../infra/product-catalog.repo';

export async function getAllProducts() {
  return productCatalogRepository.findAll();
}
