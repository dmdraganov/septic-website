import { LegalDocumentRepository } from '@/modules/legal-documents/infra/repositories/legal-document.repo';
import { sql } from 'drizzle-orm';
import {
  consentDocumentsTable,
  privacyDocumentsTable,
} from '@/shared/infra/db/schema';
import type { DbClient } from '@/shared/infra/db/db';
import {
  INITIAL_CONSENT_MARKDOWN,
  INITIAL_PRIVACY_MARKDOWN,
} from '../data/legal-documents';

export async function seedLegalDocuments(db: DbClient) {
  // The seed runner wraps all tasks in a transaction. Lock before checking
  // the latest versions so a concurrent publication cannot race initialization.
  await db.execute(
    sql`lock table ${consentDocumentsTable}, ${privacyDocumentsTable} in share row exclusive mode`
  );

  const templates = {
    consent: INITIAL_CONSENT_MARKDOWN,
    privacy: INITIAL_PRIVACY_MARKDOWN,
  } as const;
  for (const kind of ['consent', 'privacy'] as const) {
    const documents = new LegalDocumentRepository(db, kind);
    const rows = await documents.list();
    if (rows.some(({ document }) => document.publishedAt)) continue;

    const template = templates[kind];
    const draft = rows.find(({ document }) => document.text === template);
    if (draft) await documents.publishDraft(draft.document.id, null);
    else await documents.createPublished(template);
  }
}
