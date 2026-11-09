import type { FindPrivacyDocumentOptions } from '../../infra/models/privacy-document';
import { privacyDocumentRepository } from '../../infra/repositories/privacy-document.repo';

export function getAllPrivacyDocuments(options: FindPrivacyDocumentOptions) {
  return privacyDocumentRepository.findAll(options);
}
