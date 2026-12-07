import { OfficeEquipment } from '@/modules/service-account/presentation/office/equipment/OfficeEquipment';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import { requireOfficePage, type OfficePageProps } from '../office-page';

export default async function EquipmentPage({ searchParams }: OfficePageProps) {
  const { query } = await requireOfficePage(['equipment'], searchParams);
  return <OfficeEquipment search={parseOfficeSearch(query)} />;
}
