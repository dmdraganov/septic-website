import { OfficeRequestConsent } from '@/modules/service-account/presentation/office/requests/OfficeRequestConsent';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import {
  requireOfficeId,
  requireOfficePage,
  type OfficeItemPageProps,
} from '../../../office-page';

export default async function RequestConsentPage({
  params,
  searchParams,
}: OfficeItemPageProps<{ id: string }>) {
  const { id } = await params;
  const { query } = await requireOfficePage(
    ['requests', id, 'consent'],
    searchParams
  );
  const { back } = parseOfficeSearch(query, ['back']);
  return <OfficeRequestConsent id={requireOfficeId(id)} back={back} />;
}
