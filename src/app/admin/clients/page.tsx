import { OfficeClients } from '@/modules/service-account/presentation/office/clients/OfficeClients';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import { requireOfficePage, type OfficePageProps } from '../office-page';

export default async function ClientsPage({ searchParams }: OfficePageProps) {
  const { query } = await requireOfficePage(['clients'], searchParams);
  return <OfficeClients search={parseOfficeSearch(query)} access={false} />;
}
