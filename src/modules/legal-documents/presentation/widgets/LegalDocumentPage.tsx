import {
  getCurrentConsentDocument,
  getCurrentPrivacyDocument,
} from '../../application/read-legal-documents';
import { LegalDocumentContent } from './LegalDocumentContent';
import { DocumentLayout } from '../layouts/DocumentLayout';
import type { LegalDocumentKind } from '../../domain/legal-document-kind';

export async function LegalDocumentPage({
  kind,
  previewText,
}: {
  kind: LegalDocumentKind;
  previewText?: string;
}) {
  const privacy = kind === 'privacy';
  const title = privacy
    ? 'Политика обработки персональных данных'
    : 'Согласие на обработку персональных данных';
  const document =
    previewText === undefined
      ? await (privacy
          ? getCurrentPrivacyDocument()
          : getCurrentConsentDocument())
      : undefined;
  return (
    <DocumentLayout title={title}>
      <LegalDocumentContent
        markdown={previewText ?? document?.text}
        publishedAt={document?.publishedAt ?? undefined}
        relatedHref={privacy ? '/consent' : '/privacy'}
        relatedTitle={
          privacy
            ? 'Согласие на обработку персональных данных'
            : 'Политика конфиденциальности'
        }
      />
    </DocumentLayout>
  );
}
