import { redirect } from 'next/navigation';
import { OfficeClient } from '@/modules/service-account/presentation/office/clients/OfficeClients';
import { officeHref } from '@/modules/service-account/presentation/office/office-ui';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import {
  requireOfficeId,
  requireOfficePage,
  type OfficeItemPageProps,
} from '../../office-page';

export default async function ClientPage({
  params,
  searchParams,
}: OfficeItemPageProps<{ id: string }>) {
  const { id } = await params;
  const { actorId, admin, query } = await requireOfficePage(
    ['clients', id],
    searchParams
  );
  const clientId = requireOfficeId(id);
  const search = parseOfficeSearch(query);
  if (admin && /^\/admin\/access(\?|$)/.test(search.back ?? '')) {
    redirect(officeHref('/admin/access/' + clientId, { back: search.back }));
  }
  return (
    <OfficeClient
      id={clientId}
      search={search}
      admin={admin}
      actorId={actorId}
      access={false}
    />
  );
}
