import type { Product } from 'schema-dts';
import type { Product as CatalogProduct } from '../infra/models/product';
import { mediaFilename } from '@/shared/domain/media/image';
import { organizationId } from '@/shared/presentation/structured-data/site';

export function productStructuredData(
  url: URL,
  product: Pick<CatalogProduct, 'name' | 'description' | 'price' | 'images'>
): Product {
  const image = product.images.find(({ path }) =>
    mediaFilename('products', path)
  );

  return {
    '@type': 'Product',
    '@id': new URL('#product', url).href,
    name: product.name,
    description: product.description?.trim() || undefined,
    image: image ? new URL(image.path, url).href : undefined,
    url: url.href,
    offers: {
      '@type': 'Offer',
      price: product.price,
      priceCurrency: 'RUB',
      url: url.href,
      seller: { '@id': organizationId(url.origin) },
    },
  };
}
