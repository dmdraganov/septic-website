import { OfficeLegalDocuments } from '@/modules/legal-documents/presentation/office/OfficeLegalDocuments';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import {
  requireOfficeId,
  requireOfficePage,
  type OfficeItemPageProps,
} from '../../../../office-page';
import { requireDocumentKind } from '../../../document-kind';

export default async function DocumentPreviewPage({
  params,
  searchParams,
}: OfficeItemPageProps<{ kind: string; version: string }>) {
  const { kind, version } = await params;
  const { query } = await requireOfficePage(
    ['documents', kind, version, 'preview'],
    searchParams,
    'admin'
  );
  return (
    <OfficeLegalDocuments
      kind={requireDocumentKind(kind)}
      version={String(requireOfficeId(version))}
      preview
      search={parseOfficeSearch(query, ['back', 'documentResult', 'from'])}
    />
  );
}
