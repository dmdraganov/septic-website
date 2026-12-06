import { consentDocumentRepository } from '../infra/repositories/consent-document.repo';
import { privacyDocumentRepository } from '../infra/repositories/privacy-document.repo';
import { assertConsentRevision } from '../domain/consent-revision';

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
