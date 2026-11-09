import type { FindConsentDocumentOptions } from '../../infra/models/consent-document';
import { consentDocumentRepository } from '../../infra/repositories/consent-document.repo';

export function getAllConsentDocuments(options: FindConsentDocumentOptions) {
  return consentDocumentRepository.findAll(options);
}
