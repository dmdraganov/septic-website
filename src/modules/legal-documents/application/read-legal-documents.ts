import { consentDocumentRepository } from '../infra/repositories/consent-document.repo';
import { privacyDocumentRepository } from '../infra/repositories/privacy-document.repo';
import { assertConsentRevision } from '../domain/consent-revision';
import { hasMissingDocumentDetails } from '../domain/assert-document-text';

export function getCurrentConsentDocument() {
  return consentDocumentRepository.findAvailable();
}

export async function checkCurrentConsentRevision(id: number) {
  return assertConsentRevision(await getCurrentConsentDocument(), id);
}

export function getRequestConsentDocument(requestId: number) {
  return consentDocumentRepository.findByRequest(requestId);
}

export async function getCurrentPrivacyDocument() {
  const document = await privacyDocumentRepository.findCurrent();
  if (
    process.env.NODE_ENV === 'production' &&
    document &&
    hasMissingDocumentDetails(document.text)
  )
    return undefined;
  return document;
}
