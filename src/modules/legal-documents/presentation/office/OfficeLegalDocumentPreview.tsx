import { notFound, redirect } from 'next/navigation';
import { getOfficeDocumentRevision } from '@/modules/legal-documents/application/office-documents';
import type { LegalDocumentKind } from '@/modules/legal-documents/domain/legal-document-kind';
import { OfficePreviewLayout } from '@/modules/service-account/presentation/office/layouts/OfficePreviewLayout';
import { officeHref, type Search } from '@/shared/domain/office-search';
import { LegalDocumentPage } from '../widgets/LegalDocumentPage';
import { documentListPath, officeDocumentBack } from './document-navigation';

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

  const path = documentListPath(kind) + '/' + id;
  const back = officeDocumentBack(kind, search.back);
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
