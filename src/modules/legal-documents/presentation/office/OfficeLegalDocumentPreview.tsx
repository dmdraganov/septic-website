import { notFound, redirect } from 'next/navigation';
import { getOfficeDocumentRevision } from '@/modules/legal-documents/application/office-documents';
import {
  legalDocuments,
  type LegalDocumentKind,
} from '@/modules/legal-documents/domain/legal-document-kind';
import { OfficeForm } from '@/modules/service-account/presentation/office/OfficeForm';
import { SitePreview } from '@/shared/presentation/components/navigation/SiteLink';
import { documentPublication } from './document-publication';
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
      title={
        <span className="inline-meta">
          <span>Предпросмотр</span>
          <span>{legalDocuments[kind].title}</span>
        </span>
      }
      status={`Сохранённый черновик №${id}`}
      action={
        <OfficeForm
          {...documentPublication(kind, revision, back)}
          protectChanges={false}
        />
      }
    >
      <SitePreview>
        <LegalDocumentPage kind={kind} previewText={revision.text} />
      </SitePreview>
    </OfficePreviewLayout>
  );
}
