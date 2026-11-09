import type { LegalDocumentKind } from '../domain/legal-document-kind';
import { assertDocumentText } from '../domain/assert-document-text';
import { legalDocumentRepositories } from './repositories';

export function updateLegalDocumentDraft(
  kind: LegalDocumentKind,
  id: number,
  text: string
) {
  assertDocumentText(text);
  return legalDocumentRepositories[kind].updateDraft(id, text);
}
