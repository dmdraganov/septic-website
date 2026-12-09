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
    'status',
    'assignee',
    'topic',
    'source',
    'from',
    'to',
    'closedFrom',
    'closedTo',
    'reason',
    'customer',
    'sort',
    'page',
    'pageSize',
    'visitDay',
    'back',
  ]);
  return <OfficeRequestList search={search} actorId={actorId} />;
}
