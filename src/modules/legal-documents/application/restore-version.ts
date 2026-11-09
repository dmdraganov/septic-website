import type { LegalDocumentKind } from '../domain/legal-document-kind';
import { legalDocumentRepositories } from './repositories';

export async function restoreLegalDocumentVersion(
  kind: LegalDocumentKind,
  id: number,
  publisherId: number
) {
  const repository = legalDocumentRepositories[kind];
  const version = await repository.findById(id);
  if (!version?.publishedAt) return undefined;

  const [restored] = await repository.create(
    { text: version.text },
    publisherId
  );
  return restored;
}
