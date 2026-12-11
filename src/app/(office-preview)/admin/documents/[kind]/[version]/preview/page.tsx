import type { Metadata } from 'next';
import { requireDocumentKind } from '@/app/admin/documents/document-kind';
import { OfficeLegalDocumentPreview } from '@/modules/legal-documents/presentation/office/OfficeLegalDocumentPreview';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import {
  requireOfficeId,
  requireOfficePage,
  type OfficeItemPageProps,
} from '@/app/admin/office-page';

export const metadata: Metadata = {
  title: 'Предпросмотр документа',
  robots: { index: false, follow: false },
};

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
    <OfficeLegalDocumentPreview
      kind={requireDocumentKind(kind)}
      id={requireOfficeId(version)}
      search={parseOfficeSearch(query, ['back', 'documentResult', 'from'])}
    />
  );
}
