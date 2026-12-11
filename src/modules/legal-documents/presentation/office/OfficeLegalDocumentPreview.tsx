import { notFound, redirect } from 'next/navigation';
import { getOfficeDocumentRevision } from '@/modules/legal-documents/application/office-documents';
import type { LegalDocumentKind } from '@/modules/legal-documents/domain/legal-document-kind';
import { OfficePreviewLayout } from '@/modules/service-account/presentation/office/layouts/OfficePreviewLayout';
import {
  officeHref,
  officeReturnHref,
  type Search,
} from '@/shared/domain/office-search';
import { LegalDocumentPage } from '../widgets/LegalDocumentPage';

export async function OfficeLegalDocumentPreview({
  kind,
  id,
  search,
}: {
  kind: LegalDocumentKind;
  id: number;
  search: Search;
}) {
  const revision = await getOfficeDocumentRevision(kind, id);
  if (!revision) notFound();

  const path = `/admin/documents/${kind}/${id}`;
  const back = officeReturnHref(search.back, ['/admin/audit']);
  if (revision.publishedAt) {
    redirect(
      officeHref(path, {
        back,
        documentResult: search.documentResult,
        from: search.from,
      })
    );
  }

  return (
    <OfficePreviewLayout
      backHref={officeHref(path, { back })}
      title="Предпросмотр документа"
      status={`Сохранённый черновик №${id}`}
    >
      <LegalDocumentPage kind={kind} previewText={revision.text} />
    </OfficePreviewLayout>
  );
}
