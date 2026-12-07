import { OfficeNewEquipment } from '@/modules/service-account/presentation/office/equipment/OfficeEquipmentDetail';
import { requireOfficePage, type OfficePageProps } from '../../office-page';

export default async function NewEquipmentPage({
  searchParams,
}: OfficePageProps) {
  await requireOfficePage(['equipment', 'new'], searchParams);
  return <OfficeNewEquipment />;
}
