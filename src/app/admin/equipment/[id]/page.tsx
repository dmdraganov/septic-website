import { OfficeEquipmentDetail } from '@/modules/service-account/presentation/office/equipment/OfficeEquipmentDetail';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import {
  requireOfficeId,
  requireOfficePage,
  type OfficeItemPageProps,
} from '../../office-page';

export default async function EquipmentDetailPage({
  params,
  searchParams,
}: OfficeItemPageProps<{ id: string }>) {
  const { id } = await params;
  const { query } = await requireOfficePage(['equipment', id], searchParams);
  return (
    <OfficeEquipmentDetail
      id={requireOfficeId(id)}
      search={parseOfficeSearch(query)}
    />
  );
}
