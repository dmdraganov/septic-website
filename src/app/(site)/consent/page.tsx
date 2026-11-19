import type { Metadata } from 'next';
import { LegalDocumentPage } from '@/modules/legal-documents/presentation/widgets/LegalDocumentPage';
export const metadata: Metadata = {
  title: 'Согласие на обработку персональных данных',
};
export default function Consent() {
  return <LegalDocumentPage kind="consent" />;
}
