import type { Metadata } from 'next';
import {
  requireOfficeId,
  requireOfficePage,
  type OfficeItemPageProps,
} from '@/app/admin/office-page';
import { OfficeProductEditor } from '@/modules/products/presentation/office/OfficeProductEditor';
import { readPublicCatalogHref } from '@/modules/products/presentation/public-catalog-data';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';

export const metadata: Metadata = {
  title: 'Предпросмотр модели',
  robots: { index: false, follow: false },
};

export default async function ProductPreviewPage({
  params,
  searchParams,
}: OfficeItemPageProps<{ id: string }>) {
  const { id } = await params;
  const { query } = await requireOfficePage(
    ['catalog', id, 'preview'],
    searchParams,
    'admin'
  );
  const productId = requireOfficeId(id);
  const { back, catalogPreview } = parseOfficeSearch(query, [
    'back',
    'catalogPreview',
  ]);
  return (
    <OfficeProductEditor
      id={productId}
      preview={
        catalogPreview === 'card'
          ? { view: 'card' }
          : { view: 'page', catalogHref: await readPublicCatalogHref() }
      }
      backToCatalog={back}
    />
  );
}
