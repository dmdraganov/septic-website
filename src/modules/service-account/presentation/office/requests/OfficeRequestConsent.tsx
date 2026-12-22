import { notFound } from 'next/navigation';
import Link from 'next/link';
import styles from './request-consent.module.css';
import { getRequestConsentDocument } from '@/modules/legal-documents/application/read-legal-documents';
import { LegalDocumentContent } from '@/modules/legal-documents/presentation/widgets/LegalDocumentContent';
import documentStyles from '@/modules/legal-documents/presentation/styles/document.module.css';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { LinesSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { Heading, officeHref } from '../office-ui';

export function OfficeRequestConsent({
  id,
  back,
}: {
  id: number;
  back?: string;
}) {
  const href =
    officeHref('/admin/requests/' + id, { back }) + '#request-message';
  const label = `К заявке №${id}`;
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
            fallback={null}
            errorFallback={null}
          >
            {({ id: version }) => (
              <span className="inline-meta">
                <span>Заявка №{id}</span>
                <span>Редакция №{version}</span>
              </span>
            )}
          </AsyncRegion>
        }
        back={{ href, label }}
      />
      <article
        className={`office-document-preview ${documentStyles.page} ${styles.document}`}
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
      <Link href={href} className="office-back">
        {label}
      </Link>
    </>
  );
}
