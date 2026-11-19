import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { LinesSkeleton } from '@/shared/presentation/components/DataSkeleton';
import {
  getCurrentConsentDocument,
  getCurrentPrivacyDocument,
} from '../../application/read-legal-documents';
import { LegalDocumentContent } from './LegalDocumentContent';
import { DocumentLayout } from '../layouts/DocumentLayout';
export function LegalDocumentPage({ kind }: { kind: 'privacy' | 'consent' }) {
  const privacy = kind === 'privacy';
  const title = privacy
    ? 'Политика обработки персональных данных'
    : 'Согласие на обработку персональных данных';
  const documentPromise = privacy
    ? getCurrentPrivacyDocument()
    : getCurrentConsentDocument();
  return (
    <DocumentLayout title={title}>
      <AsyncRegion
        value={documentPromise}
        fallback={<LinesSkeleton lines={12} />}
      >
        {(document) => (
          <LegalDocumentContent
            markdown={document?.text}
            relatedHref={privacy ? '/consent' : '/privacy'}
            relatedTitle={
              privacy
                ? 'Согласие на обработку персональных данных'
                : 'Политика конфиденциальности'
            }
          />
        )}
      </AsyncRegion>
    </DocumentLayout>
  );
}
