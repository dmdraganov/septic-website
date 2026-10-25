import { productCatalogRepository } from '../../infra/product-catalog.repo';

export async function getProduct(slug: string) {
  return productCatalogRepository.findBySlug(slug);
}
