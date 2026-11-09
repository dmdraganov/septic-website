import type { LegalDocumentKind } from '../domain/legal-document-kind';
import { legalDocumentRepositories } from './repositories';

export function publishLegalDocumentDraft(
  kind: LegalDocumentKind,
  id: number,
  publisherId: number
) {
  return legalDocumentRepositories[kind].publishDraft(id, publisherId);
}
