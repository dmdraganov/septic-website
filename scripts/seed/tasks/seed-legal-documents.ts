import { LegalDocumentRepository } from '@/modules/legal-documents/infra/repositories/legal-document.repo';
import { sql } from 'drizzle-orm';
import {
  consentDocumentsTable,
  privacyDocumentsTable,
  reviewPublicationDocumentsTable,
} from '@/shared/infra/db/schema';
import type { DbClient } from '@/shared/infra/db/db';
import { initialLegalDocumentTemplates } from '../data/legal-documents';
import {
  legalDocuments,
  type LegalDocumentKind,
} from '@/modules/legal-documents/domain/legal-document-kind';

export async function seedLegalDocuments(db: DbClient) {
  // The seed runner wraps all tasks in a transaction. Lock before checking
  // the latest versions so a concurrent publication cannot race initialization.
  await db.execute(
    sql`lock table ${consentDocumentsTable}, ${privacyDocumentsTable}, ${reviewPublicationDocumentsTable} in share row exclusive mode`
  );

  const templates = initialLegalDocumentTemplates();
  for (const kind of Object.keys(legalDocuments) as LegalDocumentKind[]) {
    const documents = new LegalDocumentRepository(db, kind);
    if (!(await documents.listRevisionOptions(true)).length) {
      await documents.createDraft(templates[kind]);
    }
  }
}

// Only local demo requests and reviews need published fixtures.
export async function publishLocalFixtures(db: DbClient) {
  if (process.env.NODE_ENV === 'production') return;
  const templates = initialLegalDocumentTemplates();
  for (const kind of Object.keys(legalDocuments) as LegalDocumentKind[]) {
    const documents = new LegalDocumentRepository(db, kind);
    if (await documents.findCurrent()) continue;
    const draft = await documents.findDraftByText(templates[kind]);
    if (draft) await documents.publishDraft(draft.id, null);
  }
}
