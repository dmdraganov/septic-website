import { revalidatePath } from 'next/cache';
import { invalidateSitemapProducts } from '@/modules/products/presentation/sitemap-products';
import { invalidatePublicReviews } from '@/modules/reviews/presentation/public-reviews-cache';

export function revalidatePublicProduct(slug: string) {
  revalidatePath('/');
  revalidatePath(`/products/${slug}`);
  invalidateSitemapProducts();
  invalidatePublicReviews();
}
