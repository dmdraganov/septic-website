import type { LegalDocumentKind } from '../domain/legal-document-kind';
import { compareMarkdown } from '../domain/compare-markdown';
import { legalDocumentRepositories } from './repositories';

export async function compareLegalDocumentVersions(
  kind: LegalDocumentKind,
  beforeId: number,
  afterId: number
) {
  const repository = legalDocumentRepositories[kind];
  const [before, after] = await Promise.all([
    repository.findById(beforeId),
    repository.findById(afterId),
  ]);
  if (!before || !after) return undefined;

  return { before, after, change: compareMarkdown(before.text, after.text) };
}
