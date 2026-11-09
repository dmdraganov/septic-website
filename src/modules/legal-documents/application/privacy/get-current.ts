import { privacyDocumentRepository } from '../../infra/repositories/privacy-document.repo';

export function getCurrentPrivacyDocument() {
  return privacyDocumentRepository.findCurrent();
}
