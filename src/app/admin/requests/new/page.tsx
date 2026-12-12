import { OfficeNewRequest } from '@/modules/service-account/presentation/office/requests/OfficeRequests';
import { requireOfficePage, type OfficePageProps } from '../../office-page';

export default async function NewRequestPage({
  searchParams,
}: OfficePageProps) {
  await requireOfficePage(['requests', 'new'], searchParams);
  return <OfficeNewRequest />;
}
