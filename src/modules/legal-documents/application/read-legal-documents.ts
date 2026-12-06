import { consentDocumentRepository } from '../infra/repositories/consent-document.repo';
import { privacyDocumentRepository } from '../infra/repositories/privacy-document.repo';
import { assertConsentRevision } from '../domain/consent-revision';
import { reviewPublicationDocumentRepository } from '../infra/repositories/review-publication-document.repo';
import type { LegalDocumentKind } from '../domain/legal-document-kind';

export function getCurrentConsentDocument() {
  return consentDocumentRepository.findAvailable();
}

export async function checkCurrentConsentRevision(id: number) {
  return assertConsentRevision(await getCurrentConsentDocument(), id);
}

export function getRequestConsentDocument(requestId: number) {
  return consentDocumentRepository.findByRequest(requestId);
}

export function getCurrentPrivacyDocument() {
  return privacyDocumentRepository.findCurrent();
}

export function getCurrentReviewPublicationDocument() {
  return reviewPublicationDocumentRepository.findCurrent();
}

export async function getPublishedReviewPublicationDocument(id: number) {
  const document = await reviewPublicationDocumentRepository.find(id);
  return document?.publishedAt ? document : undefined;
}

export const getCurrentLegalDocument = {
  consent: getCurrentConsentDocument,
  privacy: getCurrentPrivacyDocument,
  'review-publication': getCurrentReviewPublicationDocument,
} satisfies Record<LegalDocumentKind, () => Promise<unknown>>;
