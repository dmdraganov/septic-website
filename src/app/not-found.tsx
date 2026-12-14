import type { Metadata } from 'next';
import { NotFoundState } from '@/shared/presentation/widgets/NotFoundState';
import { readPublicCatalogHref } from '@/modules/products/presentation/public-catalog-data';

export const metadata: Metadata = { title: 'Страница не найдена' };

export default async function NotFound() {
  return <NotFoundState catalogHref={await readPublicCatalogHref()} />;
}
