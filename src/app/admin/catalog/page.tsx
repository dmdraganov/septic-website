import { OfficeCatalog } from '@/modules/products/presentation/office/OfficeCatalog';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import { requireOfficePage, type OfficePageProps } from '../office-page';

export default async function CatalogPage({ searchParams }: OfficePageProps) {
  const { query } = await requireOfficePage(['catalog'], searchParams, 'admin');
  return <OfficeCatalog search={parseOfficeSearch(query)} />;
}
