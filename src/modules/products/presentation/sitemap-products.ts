import { unstable_cache, updateTag } from 'next/cache';
import { productCatalogController } from './controllers/catalog.controller';

const tag = 'sitemap-products';

export const readSitemapProducts = unstable_cache(
  async () => {
    const products = await productCatalogController.getAllProducts();
    return products.map(({ slug, updatedAt, createdAt }) => ({
      slug,
      lastModified: (updatedAt ?? createdAt).toISOString(),
    }));
  },
  ['sitemap-products'],
  { tags: [tag], revalidate: 3600 }
);

export function invalidateSitemapProducts() {
  updateTag(tag);
}
