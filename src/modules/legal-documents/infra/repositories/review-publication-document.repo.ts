import { db, type DbClient } from '@/shared/infra/db/db';
import { ReviewPublicationRevisionChanged } from '../../domain/consent-revision';
import { LegalDocumentRepository } from './legal-document.repo';

export const reviewPublicationDocumentRepository = new LegalDocumentRepository(
  db,
  'review-publication'
);

export async function assertReviewPublicationRevision(
  id: number,
  transaction?: DbClient
) {
  const document = transaction
    ? await new LegalDocumentRepository(
        transaction,
        'review-publication'
      ).findCurrent(true)
    : await reviewPublicationDocumentRepository.findCurrent();
  if (!document || document.id !== id)
    throw new ReviewPublicationRevisionChanged(document?.id ?? null);
}
