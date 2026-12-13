import { OfficeNewRequest } from '@/modules/service-account/presentation/office/requests/OfficeRequests';
import { manualRequestContext } from '@/modules/service-account/presentation/office/requests/manual-request';
import { requireOfficePage, type OfficePageProps } from '../../office-page';

export default async function NewRequestPage({
  searchParams,
}: OfficePageProps) {
  const { query, admin } = await requireOfficePage(
    ['requests', 'new'],
    searchParams
  );
  return <OfficeNewRequest {...manualRequestContext(query)} admin={admin} />;
}
