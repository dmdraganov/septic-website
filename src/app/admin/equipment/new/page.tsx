import { OfficeNewEquipment } from '@/modules/service-account/presentation/office/equipment/OfficeEquipmentDetail';
import { integer } from '@/modules/service-account/domain/office-search';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import { requireOfficePage, type OfficePageProps } from '../../office-page';

export default async function NewEquipmentPage({
  searchParams,
}: OfficePageProps) {
  const { query } = await requireOfficePage(['equipment', 'new'], searchParams);
  const { request } = parseOfficeSearch(query, ['request']);
  return <OfficeNewEquipment requestId={integer(request)} />;
}
