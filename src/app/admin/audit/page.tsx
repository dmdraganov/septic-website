import { OfficeAudit } from '@/modules/service-account/presentation/office/audit/OfficeAudit';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import { requireOfficePage, type OfficePageProps } from '../office-page';

export default async function AuditPage({ searchParams }: OfficePageProps) {
  const { query } = await requireOfficePage(['audit'], searchParams, 'admin');
  return <OfficeAudit search={parseOfficeSearch(query)} />;
}
