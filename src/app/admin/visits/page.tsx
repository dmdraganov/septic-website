import { OfficeVisits } from '@/modules/service-account/presentation/office/visits/OfficeVisits';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import { requireOfficePage, type OfficePageProps } from '../office-page';

export default async function VisitsPage({ searchParams }: OfficePageProps) {
  const { query } = await requireOfficePage(['visits'], searchParams);
  return <OfficeVisits search={parseOfficeSearch(query)} />;
}
