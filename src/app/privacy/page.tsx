import type { Metadata } from 'next';
import { DocumentLayout } from '@/shared/presentation/layouts/DocumentLayout';
import { PrivacyContent } from '@/shared/presentation/widgets/legal/PrivacyContent';

export const metadata: Metadata = {
  title: 'Политика обработки персональных данных',
};

export default function Privacy() {
  return (
    <DocumentLayout title="Политика обработки персональных данных">
      <PrivacyContent />
    </DocumentLayout>
  );
}
