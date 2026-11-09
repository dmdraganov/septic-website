import type { CreatePrivacyDocumentDto } from '../../infra/models/privacy-document';
import { privacyDocumentRepository } from '../../infra/repositories/privacy-document.repo';

export function createPrivacyDocument(input: CreatePrivacyDocumentDto) {
  return privacyDocumentRepository.create(input);
}
