import { productCatalogRepository } from '../infra/product-catalog.repo';

export async function getProduct(slug: string) {
  const result = await productCatalogRepository.findBySlug(slug);
  return result;
}
