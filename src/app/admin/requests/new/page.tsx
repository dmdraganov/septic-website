import { OfficeNewRequest } from '@/modules/service-account/presentation/office/requests/OfficeRequests';
import { integer } from '@/modules/service-account/domain/office-search';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import { requireOfficePage, type OfficePageProps } from '../../office-page';

export default async function NewRequestPage({
  searchParams,
}: OfficePageProps) {
  const { query } = await requireOfficePage(['requests', 'new'], searchParams);
  const { installation } = parseOfficeSearch(query, ['installation']);
  return <OfficeNewRequest installationId={integer(installation)} />;
}
