import { OfficeProductEditor } from '@/modules/products/presentation/office/OfficeProductEditor';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import { requireOfficePage, type OfficePageProps } from '../../office-page';

export default async function NewProductPage({
  searchParams,
}: OfficePageProps) {
  const { query } = await requireOfficePage(
    ['catalog', 'new'],
    searchParams,
    'admin'
  );
  const { back, catalogResult } = parseOfficeSearch(query, [
    'back',
    'catalogResult',
  ]);
  return <OfficeProductEditor backToCatalog={back} result={catalogResult} />;
}
