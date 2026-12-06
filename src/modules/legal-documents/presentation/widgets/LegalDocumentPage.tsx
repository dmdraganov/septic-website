import {
  getCurrentConsentDocument,
  getCurrentPrivacyDocument,
} from '../../application/read-legal-documents';
import { LegalDocumentContent } from './LegalDocumentContent';
import { DocumentLayout } from '../layouts/DocumentLayout';
import type { LegalDocumentKind } from '../../domain/legal-document-kind';

const documentTitles: Record<LegalDocumentKind, string> = {
  consent: 'Согласие на обработку персональных данных',
  privacy: 'Политика обработки персональных данных',
};

export async function LegalDocumentPage({
  kind,
  previewText,
}: {
  kind: LegalDocumentKind;
  previewText?: string;
}) {
  const privacy = kind === 'privacy';
  const relatedKind = privacy ? 'consent' : 'privacy';
  const document =
    previewText === undefined
      ? await (privacy
          ? getCurrentPrivacyDocument()
          : getCurrentConsentDocument())
      : undefined;
  return (
    <DocumentLayout title={documentTitles[kind]}>
      <LegalDocumentContent
        markdown={previewText ?? document?.text}
        publishedAt={document?.publishedAt ?? undefined}
        relatedHref={`/${relatedKind}`}
        relatedTitle={documentTitles[relatedKind]}
      />
    </DocumentLayout>
  );
}
