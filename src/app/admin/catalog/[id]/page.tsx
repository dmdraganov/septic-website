import { OfficeProductEditor } from '@/modules/products/presentation/office/OfficeProductEditor';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import {
  requireOfficeId,
  requireOfficePage,
  type OfficeItemPageProps,
} from '../../office-page';

export default async function ProductPage({
  params,
  searchParams,
}: OfficeItemPageProps<{ id: string }>) {
  const { id } = await params;
  const { query } = await requireOfficePage(
    ['catalog', id],
    searchParams,
    'admin'
  );
  const { back, catalogResult } = parseOfficeSearch(query, [
    'back',
    'catalogResult',
  ]);
  return (
    <OfficeProductEditor
      id={requireOfficeId(id)}
      backToCatalog={back}
      result={catalogResult}
    />
  );
}
