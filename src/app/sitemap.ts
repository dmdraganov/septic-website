import type { MetadataRoute } from 'next';
import { notFound } from 'next/navigation';
import { readSitemapProducts } from '@/modules/products/presentation/sitemap-products';
import { getSiteOrigin } from '@/shared/config/site-origin';
import {
  catalogHrefForOverview,
  catalogPath,
} from '@/modules/products/domain/public-catalog';
import { readPublicCatalogOverview } from '@/modules/products/presentation/public-catalog-data';

export const dynamic = 'force-dynamic';
// Sitemap entries must reflect the current publication state after a restart.
export const fetchCache = 'force-no-store';

const publicPaths = [
  '/',
  '/about',
  '/services',
  '/contacts',
  '/privacy',
  '/consent',
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getSiteOrigin();
  if (!origin) notFound();

  const [products, overview] = await Promise.all([
    readSitemapProducts(),
    readPublicCatalogOverview(),
  ]);

  return [
    ...publicPaths.map((path) => ({ url: new URL(path, origin).href })),
    ...(catalogHrefForOverview(overview) === catalogPath
      ? [{ url: new URL(catalogPath, origin).href }]
      : []),
    ...products.map(({ slug, lastModified }) => ({
      url: new URL(`/products/${slug}`, origin).href,
      lastModified,
    })),
  ];
}
