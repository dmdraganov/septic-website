import type { Metadata } from 'next';
import { LegalDocumentPage } from '@/modules/legal-documents/presentation/widgets/LegalDocumentPage';
export const metadata: Metadata = {
  title: 'Политика обработки персональных данных',
};
export default function Privacy() {
  return <LegalDocumentPage kind="privacy" />;
}
