import { OfficeLegalDocuments } from '@/modules/legal-documents/presentation/office/OfficeLegalDocuments';
import { parseOfficeDocumentSearch } from '@/modules/service-account/presentation/office/search-params';
import { requireOfficePage, type OfficeItemPageProps } from '../../office-page';
import { requireDocumentKind } from '../document-kind';

export default async function DocumentVersionsPage({
  params,
  searchParams,
}: OfficeItemPageProps<{ kind: string }>) {
  const { kind } = await params;
  const { query } = await requireOfficePage(
    ['documents', kind],
    searchParams,
    'admin'
  );
  return (
    <OfficeLegalDocuments
      kind={requireDocumentKind(kind)}
      search={parseOfficeDocumentSearch(query)}
    />
  );
}
