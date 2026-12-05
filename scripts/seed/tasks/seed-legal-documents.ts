import { LegalDocumentRepository } from '@/modules/legal-documents/infra/repositories/legal-document.repo';
import { sql } from 'drizzle-orm';
import { hasMissingDocumentDetails } from '@/modules/legal-documents/domain/assert-document-text';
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
    const published = rows.find(({ document }) => document.publishedAt);
    const template = templates[kind];
    if (process.env.NODE_ENV !== 'production' && !published) {
      await documents.createPublished(template);
      continue;
    }
    if (published && !hasMissingDocumentDetails(published.document.text))
      continue;
    if (!rows.some(({ document }) => document.text === template))
      await documents.createDraft(template);
  }
}
