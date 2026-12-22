import { publicPageMetadata } from '@/shared/config/public-page-metadata';
import { LegalDocumentPage } from '@/modules/legal-documents/presentation/widgets/LegalDocumentPage';
export const dynamic = 'force-dynamic';

export const metadata = publicPageMetadata('/privacy', {
  title: 'Политика обработки персональных данных',
  description:
    'Политика обработки персональных данных компании «Новый горизонт».',
});
export default function Privacy() {
  return <LegalDocumentPage kind="privacy" />;
}
