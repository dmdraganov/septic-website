import { OfficeProductEditor } from '@/modules/products/presentation/office/OfficeProductEditor';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import {
  requireOfficeId,
  requireOfficePage,
  type OfficeItemPageProps,
} from '../../../office-page';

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
  const { back, catalogPreview, catalogResult } = parseOfficeSearch(query, [
    'back',
    'catalogPreview',
    'catalogResult',
  ]);
  return (
    <OfficeProductEditor
      id={requireOfficeId(id)}
      preview
      backToCatalog={back}
      previewCard={catalogPreview === 'card'}
      result={catalogResult}
    />
  );
}
