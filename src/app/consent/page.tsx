import type { Metadata } from 'next';
import { DocumentLayout } from '@/shared/presentation/layouts/DocumentLayout';
import { ConsentContent } from '@/shared/presentation/widgets/legal/ConsentContent';

export const metadata: Metadata = {
  title: 'Согласие на обработку персональных данных',
};

export default function Consent() {
  return (
    <DocumentLayout title="Согласие на обработку персональных данных">
      <ConsentContent />
    </DocumentLayout>
  );
}
