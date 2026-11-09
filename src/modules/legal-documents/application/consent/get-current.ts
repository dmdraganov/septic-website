import { consentDocumentRepository } from '../../infra/repositories/consent-document.repo';

export function getCurrentConsentDocument() {
  return consentDocumentRepository.findCurrent();
}
