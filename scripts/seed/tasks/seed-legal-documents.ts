import { LegalDocumentRepository } from '@/modules/legal-documents/infra/repositories/legal-document.repo';
import { sql } from 'drizzle-orm';
import { ConsentDocumentRepository } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
import { PrivacyDocumentRepository } from '@/modules/legal-documents/infra/repositories/privacy-document.repo';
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

  const consent = new ConsentDocumentRepository(db);
  if (!(await consent.findCurrent())) {
    await new LegalDocumentRepository(db, 'consent').createPublished(
      INITIAL_CONSENT_MARKDOWN
    );
  }

  const privacy = new PrivacyDocumentRepository(db);
  if (!(await privacy.findCurrent())) {
    await new LegalDocumentRepository(db, 'privacy').createPublished(
      INITIAL_PRIVACY_MARKDOWN
    );
  }
}
