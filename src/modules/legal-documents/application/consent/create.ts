import type { CreateConsentDocumentDto } from '../../infra/models/consent-document';
import { consentDocumentRepository } from '../../infra/repositories/consent-document.repo';

export function createConsentDocument(input: CreateConsentDocumentDto) {
  return consentDocumentRepository.create(input);
}
