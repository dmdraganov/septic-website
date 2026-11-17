import type { Metadata } from 'next';
import { connection } from 'next/server';
import { getCurrentConsentDocument } from '@/modules/legal-documents/application/read-legal-documents';
import { LegalDocumentContent } from '@/modules/legal-documents/presentation/widgets/LegalDocumentContent';
import { DocumentLayout } from '@/modules/legal-documents/presentation/layouts/DocumentLayout';

const title = 'Согласие на обработку персональных данных';

export const metadata: Metadata = { title };

export default async function Consent() {
  await connection();
  const document = await getCurrentConsentDocument();

  return (
    <DocumentLayout title={title}>
      <LegalDocumentContent
        markdown={document?.text}
        relatedHref="/privacy"
        relatedTitle="Политика обработки персональных данных"
      />
    </DocumentLayout>
  );
}
