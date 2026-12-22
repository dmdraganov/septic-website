import { OfficeRequestList } from '@/modules/service-account/presentation/office/requests/OfficeRequests';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import { requireOfficePage, type OfficePageProps } from '../office-page';

export default async function RequestsPage({ searchParams }: OfficePageProps) {
  const { actorId, query } = await requireOfficePage(
    ['requests'],
    searchParams
  );
  const search = parseOfficeSearch(query, [
    'view',
    'q',
    'exactPhone',
    'status',
    'assignee',
    'topic',
    'source',
    'contactPeriod',
    'from',
    'to',
    'closedFrom',
    'closedTo',
    'reason',
    'reviewPresence',
    'sort',
    'page',
    'pageSize',
    'back',
  ]);
  return <OfficeRequestList search={search} actorId={actorId} />;
}
