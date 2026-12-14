import { unstable_cache, updateTag } from 'next/cache';
import { after } from 'next/server';
import { cache } from 'react';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import {
  catalogHrefForOverview,
  type CatalogQuery,
} from '../domain/public-catalog';
import { productCatalogRepository } from '../infra/product-catalog.repo';

const tag = 'public-catalog-overview';
const readOverview = unstable_cache(
  async () => productCatalogRepository.readOverview(),
  [tag],
  { tags: [tag], revalidate: 3600 }
);

export const readPublicCatalogOverview = cache(async () => {
  try {
    return await readOverview();
  } catch (error) {
    after(() => logUnexpectedError('products.read_overview', error));
    return null;
  }
});

export async function readPublicCatalogHref() {
  return catalogHrefForOverview(await readPublicCatalogOverview());
}

export function readRecommendations() {
  return productCatalogRepository.findHomepage();
}

export async function readCatalogResults(query: CatalogQuery) {
  const result = await productCatalogRepository.findPage(query);
  const filtered = Boolean(
    query.q ||
    query.users ||
    query.discharge ||
    query.minPrice ||
    query.maxPrice
  );
  const hasProducts = Boolean(
    result.total ||
    (filtered &&
      (
        (await readPublicCatalogOverview()) ??
        (await productCatalogRepository.readOverview())
      ).total)
  );
  return { ...result, hasProducts };
}

export function invalidatePublicCatalogOverview() {
  updateTag(tag);
}
