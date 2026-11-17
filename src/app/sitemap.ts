import type { MetadataRoute } from 'next';
import { notFound } from 'next/navigation';
import { productCatalogController } from '@/modules/products/presentation/controllers/catalog.controller';
import { getSiteOrigin } from '@/shared/config/site-origin';

export const dynamic = 'force-dynamic';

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

  const products = await productCatalogController.getAllProducts();

  return [
    ...publicPaths.map((path) => ({ url: new URL(path, origin).href })),
    ...products.map(({ slug, updatedAt, createdAt }) => ({
      url: new URL(`/products/${slug}`, origin).href,
      lastModified: updatedAt ?? createdAt,
    })),
  ];
}
