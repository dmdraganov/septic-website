import { publicPageMetadata } from '@/shared/config/public-page-metadata';
import { LegalDocumentPage } from '@/modules/legal-documents/presentation/widgets/LegalDocumentPage';
export const dynamic = 'force-dynamic';

export const metadata = publicPageMetadata('/consent', {
  title: 'Согласие на обработку персональных данных',
  description:
    'Текст согласия на обработку персональных данных компании «Новый горизонт».',
});
export default function Consent() {
  return <LegalDocumentPage kind="consent" />;
}
