import { getCurrentLegalDocument } from '../../application/read-legal-documents';
import { LegalDocumentContent } from './LegalDocumentContent';
import { DocumentLayout } from '../layouts/DocumentLayout';
import {
  legalDocuments,
  type LegalDocumentKind,
} from '../../domain/legal-document-kind';

export async function LegalDocumentPage({
  kind,
  previewText,
  revision,
}: {
  kind: LegalDocumentKind;
  previewText?: string;
  revision?: { text: string; publishedAt: Date | null };
}) {
  const related = legalDocuments[kind === 'consent' ? 'privacy' : 'consent'];
  const document =
    previewText === undefined
      ? (revision ?? (await getCurrentLegalDocument[kind]()))
      : undefined;
  return (
    <DocumentLayout title={legalDocuments[kind].title}>
      <LegalDocumentContent
        preview={previewText !== undefined}
        markdown={previewText ?? document?.text}
        publishedAt={document?.publishedAt ?? undefined}
        relatedHref={related.href}
        relatedTitle={related.title}
      />
    </DocumentLayout>
  );
}
