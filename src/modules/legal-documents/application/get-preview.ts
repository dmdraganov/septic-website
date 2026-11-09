import type { LegalDocumentKind } from '../domain/legal-document-kind';
import { legalDocumentRepositories } from './repositories';

export function getLegalDocumentPreview(kind: LegalDocumentKind, id: number) {
  return legalDocumentRepositories[kind].findById(id);
}
