import { OfficeRequestDetail } from '@/modules/service-account/presentation/office/requests/OfficeRequestDetail';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import {
  requireOfficeId,
  requireOfficePage,
  type OfficeItemPageProps,
} from '../../office-page';

export default async function RequestPage({
  params,
  searchParams,
}: OfficeItemPageProps<{ id: string }>) {
  const { id } = await params;
  const { actorId, admin, query } = await requireOfficePage(
    ['requests', id],
    searchParams
  );
  return (
    <OfficeRequestDetail
      id={requireOfficeId(id)}
      actorId={actorId}
      admin={admin}
      search={parseOfficeSearch(query, [
        'back',
        'account',
        'task',
        'focus',
        'visitDay',
        'installation',
      ])}
    />
  );
}
