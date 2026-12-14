import { OfficeClient } from '@/modules/service-account/presentation/office/clients/OfficeClients';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import {
  requireOfficeId,
  requireOfficePage,
  type OfficeItemPageProps,
} from '../../office-page';

export default async function AccountAccessPage({
  params,
  searchParams,
}: OfficeItemPageProps<{ id: string }>) {
  const { id } = await params;
  const { actorId, query } = await requireOfficePage(
    ['access', id],
    searchParams,
    'admin'
  );
  return (
    <OfficeClient
      id={requireOfficeId(id)}
      search={parseOfficeSearch(query)}
      admin
      actorId={actorId}
      access
    />
  );
}
