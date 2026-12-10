import { productCatalogRepository } from '../../infra/product-catalog.repo';

export async function getProduct(slug: string) {
  const product = await productCatalogRepository.findBySlug(slug, {
    includeArchived: true,
  });
  if (!product) return undefined;
  if (product.deletedAt)
    return {
      status: 'archived',
      slug: product.slug,
      name: product.name,
    } as const;
  return { status: 'published', slug: product.slug, product } as const;
}
