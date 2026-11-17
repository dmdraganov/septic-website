import { consentDocumentRepository } from '../infra/repositories/consent-document.repo';
import { privacyDocumentRepository } from '../infra/repositories/privacy-document.repo';

export function getCurrentConsentDocument() {
  return consentDocumentRepository.findCurrent();
}

export function getRequestConsentDocument(requestId: number) {
  return consentDocumentRepository.findByRequest(requestId);
}

export function getCurrentPrivacyDocument() {
  return privacyDocumentRepository.findCurrent();
}
