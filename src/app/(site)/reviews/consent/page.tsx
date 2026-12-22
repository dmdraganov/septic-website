import { notFound } from 'next/navigation';
import { getPublishedReviewPublicationDocument } from '@/modules/legal-documents/application/read-legal-documents';
import { legalDocuments } from '@/modules/legal-documents/domain/legal-document-kind';
import { LegalDocumentPage } from '@/modules/legal-documents/presentation/widgets/LegalDocumentPage';
import { publicPageMetadata } from '@/shared/config/public-page-metadata';

const kind = 'review-publication';
const { title, href } = legalDocuments[kind];

export const dynamic = 'force-dynamic';
export const metadata = publicPageMetadata(href, {
  title,
  description:
    'Условия публикации отзывов о септиках компании «Новый горизонт».',
});

export default async function ReviewConsentPage({
  searchParams,
}: {
  searchParams: Promise<{ version?: string | string[] }>;
}) {
  const { version } = await searchParams;
  if (version === undefined) return <LegalDocumentPage kind={kind} />;

  if (
    typeof version !== 'string' ||
    !/^[1-9]\d{0,9}$/.test(version) ||
    Number(version) > 2_147_483_647
  )
    notFound();
  const revision = await getPublishedReviewPublicationDocument(Number(version));
  if (!revision) notFound();
  return <LegalDocumentPage kind={kind} revision={revision} />;
}
