import { consentDocumentRepository } from '../../infra/repositories/consent-document.repo';

export function getRequestConsentDocument(requestId: number) {
  return consentDocumentRepository.findByRequest(requestId);
}
