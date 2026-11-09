import type { LegalDocumentKind } from '../domain/legal-document-kind';
import { assertDocumentText } from '../domain/assert-document-text';
import { legalDocumentRepositories } from './repositories';

export function createLegalDocumentDraft(
  kind: LegalDocumentKind,
  text: string
) {
  assertDocumentText(text);
  return legalDocumentRepositories[kind].createDraft(text);
}
