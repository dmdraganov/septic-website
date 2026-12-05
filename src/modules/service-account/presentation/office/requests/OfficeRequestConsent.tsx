import { notFound } from 'next/navigation';
import { getRequestConsentDocument } from '@/modules/legal-documents/application/read-legal-documents';
import { LegalDocumentContent } from '@/modules/legal-documents/presentation/widgets/LegalDocumentContent';
import documentStyles from '@/modules/legal-documents/presentation/styles/document.module.css';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { LinesSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { Skeleton } from '@/shared/presentation/components/Skeleton';
import { Heading, officeHref } from '../office-ui';

export function OfficeRequestConsent({
  id,
  back,
}: {
  id: number;
  back?: string;
}) {
  const document = getRequestConsentDocument(id).then((result) => {
    if (!result) notFound();
    return result;
  });
  return (
    <>
      <Heading
        title="Согласие на обработку данных"
        description={
          <AsyncRegion
            value={document}
            label={null}
            fallback={<Skeleton className="h-4 w-24" />}
            errorFallback={null}
          >
            {({ id }) => 'Редакция №' + id}
          </AsyncRegion>
        }
        back={{
          href: officeHref('/admin/requests/' + id, { back }),
          label: 'К заявке',
        }}
      />
      <article
        className={`office-document-preview ${documentStyles.page}`}
        data-legal-document
      >
        <AsyncRegion value={document} fallback={<LinesSkeleton lines={6} />}>
          {({ text }) => (
            <LegalDocumentContent
              markdown={text}
              relatedHref="/privacy"
              relatedTitle="Политика конфиденциальности"
            />
          )}
        </AsyncRegion>
      </article>
    </>
  );
}
