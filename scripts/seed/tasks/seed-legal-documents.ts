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

const legacyConsentText = INITIAL_CONSENT_MARKDOWN.replace(/^## /gm, '');

export async function seedLegalDocuments(db: DbClient) {
  // The seed runner wraps all tasks in a transaction. Lock before checking
  // the latest versions so a concurrent publication cannot race initialization.
  await db.execute(
    sql`lock table ${consentDocumentsTable}, ${privacyDocumentsTable} in share row exclusive mode`
  );

  const consent = new ConsentDocumentRepository(db);
  const currentConsent = await consent.findCurrent();
  if (!currentConsent) {
    await consent.create({ text: INITIAL_CONSENT_MARKDOWN });
  } else if (currentConsent.text === legacyConsentText) {
    const [initialMarkdown] = await consent.findAll({
      filters: { text: INITIAL_CONSENT_MARKDOWN, status: 'published' },
      pagination: { limit: 1, offset: 0 },
    });
    if (!initialMarkdown)
      await consent.create({ text: INITIAL_CONSENT_MARKDOWN });
  }

  const privacy = new PrivacyDocumentRepository(db);
  if (!(await privacy.findCurrent())) {
    await privacy.create({ text: INITIAL_PRIVACY_MARKDOWN });
  }
}
