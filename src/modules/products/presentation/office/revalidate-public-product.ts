import { revalidatePath } from 'next/cache';
import { invalidateSitemapProducts } from '../sitemap-products';
import { invalidatePublicCatalogOverview } from '../public-catalog-data';
import { invalidatePublicReviews } from '@/modules/reviews/presentation/public-reviews-cache';

export function revalidatePublicCatalog() {
  revalidatePath('/');
  revalidatePath('/products');
  revalidatePath('/sitemap.xml');
  invalidatePublicCatalogOverview();
}

export function revalidatePublicProduct(slug: string) {
  revalidatePublicCatalog();
  revalidatePath(`/products/${slug}`);
  invalidateSitemapProducts();
  invalidatePublicReviews();
}
