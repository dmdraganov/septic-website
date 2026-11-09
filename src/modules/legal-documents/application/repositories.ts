import { consentDocumentRepository } from '../infra/repositories/consent-document.repo';
import { privacyDocumentRepository } from '../infra/repositories/privacy-document.repo';

export const legalDocumentRepositories = {
  consent: consentDocumentRepository,
  privacy: privacyDocumentRepository,
};
