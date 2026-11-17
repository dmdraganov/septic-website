import type { Metadata } from 'next';
import { connection } from 'next/server';
import { getCurrentPrivacyDocument } from '@/modules/legal-documents/application/read-legal-documents';
import { LegalDocumentContent } from '@/modules/legal-documents/presentation/widgets/LegalDocumentContent';
import { DocumentLayout } from '@/modules/legal-documents/presentation/layouts/DocumentLayout';

const title = 'Политика обработки персональных данных';

export const metadata: Metadata = { title };

export default async function Privacy() {
  await connection();
  const document = await getCurrentPrivacyDocument();

  return (
    <DocumentLayout title={title}>
      <LegalDocumentContent
        markdown={document?.text}
        relatedHref="/consent"
        relatedTitle="Согласие на обработку персональных данных"
      />
    </DocumentLayout>
  );
}
