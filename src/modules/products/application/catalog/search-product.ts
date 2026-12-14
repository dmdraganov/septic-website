import { productCatalogRepository } from '../../infra/product-catalog.repo';

export async function searchProduct(query: string) {
  return productCatalogRepository.searchByName(query);
}
